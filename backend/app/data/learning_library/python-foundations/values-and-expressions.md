## Names and values

A value has a type. Integers represent whole numbers, floats approximate real numbers, strings contain text, and booleans express truth values. A name refers to a value. Assignment such as `hours = 3` binds a name, and a later assignment can bind it to something else.

Operations depend on types. Two integers add numerically. Two strings join. Reading input through `input()` returns text, so convert it before arithmetic. `int('12')` produces the integer 12. `int('twelve')` raises a `ValueError` because the conversion cannot interpret that text.

## Worked example

A study session costs 12 units per hour plus a fixed fee of 2.

```python
hours_text = "3"
hourly_rate = 12
fixed_fee = 2
hours = int(hours_text)
total = hours * hourly_rate + fixed_fee

assert total == 38
print(total)
```

Multiplication runs before addition. If the fee applied to every hour, write `hours * (hourly_rate + fixed_fee)`. That gives 42. The parentheses capture a different pricing rule.

## Revision

- **Recall:** Text digits still form a string. Convert them for arithmetic.
- **Common mistake:** Using `=` to test equality. Use `==` in an expression such as `total == 38`.
- **Edge case:** The text `'3.5'` represents a decimal. Use an appropriate conversion and decide whether your program accepts fractional hours.
