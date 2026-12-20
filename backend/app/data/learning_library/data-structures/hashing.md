## A hash narrows the search

A hash table uses a hash value to locate a candidate bucket or slot. Two different keys can map to the same position. The table still checks equality. Common collision strategies include separate chaining and probing alternative slots. Load factor describes how full the table is.

## Worked example

~~~python
buckets = [[] for _ in range(10)]
for key, value in [(12, "notes"), (22, "tests")]:
    buckets[key % len(buckets)].append((key, value))

def lookup(key):
    for stored_key, value in buckets[key % len(buckets)]:
        if stored_key == key:
            return value
    return None

assert lookup(22) == "tests"
assert lookup(32) is None
~~~

With good distribution and controlled load, expected lookups can be constant time. When many keys collide the work can grow with the number of keys. For normal Python application code, built-in dictionaries and sets provide tested implementations.

## Revision

- Hash equality does not establish key equality.
- Use immutable keys with stable equality and hashing behavior.
- A map stores associated values. A set answers membership questions.
