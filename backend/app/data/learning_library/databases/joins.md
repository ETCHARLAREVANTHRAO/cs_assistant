## Keep empty groups in SQL

An inner join emits matching pairs. A left join also emits one null-extended row for each unmatched left row. The ON clause decides which pairs match. WHERE filters the resulting rows. A grouped count of a non-null right-hand identifier ignores the synthetic nulls.

## Worked example

Readers 1 and 2 exist. Reader 1 has two open loans. Reader 2 has only one returned loan.

```sql
SELECT r.id, COUNT(l.id) AS open_count
FROM readers AS r
LEFT JOIN loans AS l
  ON l.reader_id = r.id AND l.returned_at IS NULL
GROUP BY r.id
ORDER BY r.id;
```

1. Match the two open rows for reader 1.
2. Extend reader 2 with nulls because no open loan matches.
3. Count loan IDs. The result is (1,2) and (2,0). Moving the return test into WHERE would discard reader 2 because a closed loan matched before filtering.

## Revision

**Common mistake** — COUNT(*) counts even the null-extended row.

**Recall** — Which clause determines whether a loan matches? ON.
