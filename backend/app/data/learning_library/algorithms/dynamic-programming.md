## Give every state a meaning

For unlimited coins, best[s] means the minimum number needed to reach s. A solution that ends with coin c consists of one coin plus a solution for s−c.

## Worked example

~~~python
def minimum_coins(amount, coins):
    best = [0] + [float("inf")] * amount
    for total in range(1, amount + 1):
        for coin in coins:
            if coin <= total:
                best[total] = min(best[total], 1 + best[total - coin])
    return None if best[amount] == float("inf") else best[amount]

assert minimum_coins(6, [1, 3, 4]) == 2
assert minimum_coins(3, [2, 4]) is None
assert minimum_coins(0, [2, 4]) == 0
~~~

Assume a nonnegative integer amount and positive integer coins. Earlier amounts supply all dependencies and best[0]=0. The cost is O(amount × number of coins) time and O(amount) space.

## Revision

- State the meaning of one cell before coding the loops.
- Include impossible and empty states in tests.
- To reconstruct choices, record a predecessor or retrace a transition that attained the stored value.
