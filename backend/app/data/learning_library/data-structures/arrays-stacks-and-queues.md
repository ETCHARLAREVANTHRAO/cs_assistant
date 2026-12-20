## The operation determines the representation

An array stores positions so indexing does not require walking earlier elements. Inserting near the beginning of a dynamic array can shift later items. In common Python implementations, list append and removal at the end have amortized constant cost. A particular append can resize the storage. A deque supports adding and removing at both ends without shifting the whole sequence.

## Worked example

~~~python
from collections import deque

stack = ["parse", "validate"]
stack.append("render")
assert stack.pop() == "render"
assert stack[-1] == "validate"

queue = deque(["parse", "validate"])
queue.append("render")
assert queue.popleft() == "parse"
assert queue[0] == "validate"
~~~

The stack models nested work. The queue models arrivals that must be served in order. Accessing an empty stack or queue needs an explicit policy: report absence, wait for input, or signal an error.

## Revision

- Indexing and insertion are different operations with different costs.
- Python's list behaves like a dynamic array. Prefer deque for frequent removal from the front.
- State which end is being read or written before tracing an example.
