## Translate addresses and evict pages

Virtual memory splits an address space into pages. The page table maps a resident page to a physical frame with access permissions. Translation preserves the offset. A valid nonresident access can trigger a page fault so the kernel can bring in the page. A disallowed write instead needs a protection decision.

With limited frames, least recently used (LRU) discards the page touched furthest in the past. Recency can predict reuse, although tracking exact order has a cost.

## Worked example

1. With 1024-byte pages, byte address 2053 gives virtual page 2 and offset 5.
2. If page 2 maps to frame 7, the physical address is 7 × 1024 + 5 = 7173.
3. In a separate two-frame LRU trace starting empty, page requests 2, 3, 2, 4 fault three times. The third request refreshes 2, so 4 displaces 3.

## Revision

**Common mistake** — Updating recency only after misses makes the policy behave like FIFO.

**Recall** — What survives translation? The offset within the page.
