export const debuggingCases = [
  {
    id: 'lists',
    title: 'A filter skips the second match',
    skill: 'Arrays and mutation',
    incident: 'The cleanup should remove every archived record. Input [archived, archived, active] still returns an archived record.',
    code: 'for (let index = 0; index < items.length; index++) {\n  if (items[index].archived) items.splice(index, 1);\n}',
    trace: 'After removing index 0, the next archived record shifts to 0. The loop advances to 1 and visits the active record.',
    options: ['Iterate forward and use a copy of items.length.', 'Build a filtered array with items.filter(item => !item.archived).', 'Sort by title before looping.'],
    correct: 1,
    explanation: 'Filtering builds a new result without changing the indices of records being visited. A reverse loop also works when you deliberately need to mutate the original array.',
    regression: 'Check two adjacent archived records, all archived records, and an empty list.',
  },
  {
    id: 'async',
    title: 'An older search overwrites newer results',
    skill: 'Asynchronous UI',
    incident: 'The learner types “a”, then “async”. The page briefly shows “async” results before replacing them with results for “a”.',
    code: 'async function search(query) {\n  const results = await fetchResults(query);\n  setResults(results);\n}',
    trace: 'Request 1 starts, request 2 starts, request 2 resolves first, and request 1 resolves last. Both completions update the same UI.',
    options: ['Render only if the request ID still matches the latest request.', 'Cache the last response regardless of query.', 'Run setResults before awaiting fetchResults.'],
    correct: 0,
    explanation: 'The request’s start order represents user intent. Comparing a monotonic request ID before writing state preserves that order even when network completion order changes.',
    regression: 'Resolve the two mocked requests in both possible orders and check that the last typed query wins.',
  },
  {
    id: 'cache',
    title: 'A cache returns the wrong currency',
    skill: 'Caching',
    incident: 'After a product price is requested in EUR, the same product requested in USD returns the EUR amount.',
    code: 'const key = productId;\nif (prices.has(key)) return prices.get(key);\nconst price = await convertProduct(productId, currency);\nprices.set(key, price);',
    trace: 'EUR and USD requests share the same product ID. The second call hits the cache and never calls convertProduct.',
    options: ['Increase the cache lifetime.', 'Store currency inside the value without changing the key.', 'Build the key from both product ID and normalized currency.'],
    correct: 2,
    explanation: 'A cache key needs each input that can change the result. Product ID alone cannot distinguish prices in multiple currencies.',
    regression: 'Request EUR, USD, and EUR in that order. Check each price and confirm the second EUR lookup is a cache hit.',
  },
];

export const concepts = [
  {
    name: 'Hash tables', area: 'Data structures',
    explanation: 'A hash function maps a key to a bucket. Collisions occur when distinct keys land in the same bucket. A table must still compare keys to return the right value.',
    example: 'Hash 12 and 22 into 10 buckets using key % 10. Both go in bucket 2. Store both and compare the full key during lookup.',
    connection: 'In-memory lookup tables, deduplication indexes, and caches.',
    link: '/projects/mini-database', linkText: 'Build a small database',
  },
  {
    name: 'Virtual memory', area: 'Systems',
    explanation: 'Programs use virtual addresses. Page tables map virtual pages to physical frames or record that a page must be loaded.',
    example: 'For 4096-byte pages, address 8197 is page 2 plus offset 5. If page 2 maps to frame 7, physical address equals 7 × 4096 + 5.',
    connection: 'Process isolation, memory-mapped files, and page fault handling.',
    link: '/algorithms', linkText: 'Explore page replacement',
  },
  {
    name: 'Parsing', area: 'Languages',
    explanation: 'Parsing turns a sequence of tokens into a structure that captures which parts of an expression belong together.',
    example: 'The tokens 2 + 3 * 4 form Add(2, Multiply(3, 4)) when multiplication binds more tightly.',
    connection: 'Compilers, query engines, and configuration file readers.',
    link: '/automata', linkText: 'Explore state machines',
  },
  {
    name: 'Idempotency', area: 'Distributed systems',
    explanation: 'A repeated operation with the same identity has the same intended effect as one successful operation.',
    example: 'A worker receives the same job twice after a timeout. Recording the job ID with its completed result lets the second attempt return the existing result.',
    connection: 'Job queues, retryable APIs, and event processing.',
    link: '/projects/job-queue', linkText: 'Build a retryable queue',
  },
  {
    name: 'Inverted indexes', area: 'Search',
    explanation: 'An inverted index maps each term to the documents containing it. A search can start from those postings instead of scanning every document.',
    example: 'Given A = “cache key” and B = “cache hit”, cache maps to [A, B], key maps to [A], and hit maps to [B].',
    connection: 'Text search, database full-text indexes, and log search.',
    link: '/projects/personal-search', linkText: 'Build a personal search engine',
  },
  {
    name: 'Optimistic concurrency', area: 'Distributed systems',
    explanation: 'Make a change conditional on the version you read. If another writer changes it first, reload state or report a conflict.',
    example: 'Both clients read version 9. The first writes version 10. The second can still write only if the current version equals 9, so its update is rejected.',
    connection: 'Document editors, inventory systems, and concurrent APIs.',
    link: '/projects/whiteboard', linkText: 'Build a collaborative app',
  },
  {
    name: 'Backpressure', area: 'Backend',
    explanation: 'When work arrives faster than a service can process it, limiting queued work can keep response times and memory use under control.',
    example: 'If 10 jobs arrive per step and workers handle 6, the backlog grows by 4 per step until clients slow down or requests are rejected.',
    connection: 'Worker pools, streaming pipelines, and network services.',
    link: '/projects/job-queue', linkText: 'Build and measure a queue',
  },
];

export const learningPaths = [
  { title: 'Backend engineering', focus: 'APIs, storage, and handling failure', projects: ['lost-and-found', 'job-queue', 'deploy-status'] },
  { title: 'Frontend engineering', focus: 'Interactive interfaces, shared state, and networking', projects: ['lost-and-found', 'whiteboard'] },
  { title: 'Cloud and DevOps', focus: 'Deployments, service health, and recoverable work', projects: ['deploy-status', 'job-queue'] },
  { title: 'Data engineering', focus: 'Indexing, evaluation, and persistent storage', projects: ['personal-search', 'mini-database'] },
  { title: 'Systems engineering', focus: 'Storage design, benchmarks, and concurrency', projects: ['mini-database', 'job-queue'] },
  { title: 'Applied AI', focus: 'Search quality, experiment design, and reproducibility', projects: ['personal-search', 'paper-prototype'] },
];

export function simulateQueue(arrivals: number, capacity: number, limit: number, steps = 10) {
  let queued = 0;
  return Array.from({ length: steps }, (_, index) => {
    const waiting = queued + arrivals;
    const processed = Math.min(waiting, capacity);
    const remaining = waiting - processed;
    queued = Math.min(remaining, limit);
    return { step: index + 1, processed, queued, rejected: remaining - queued };
  });
}

export function simulateReservation(protectWrite: boolean, delayA: number, delayB: number) {
  const requests = [{ buyer: 'A', delay: delayA }, { buyer: 'B', delay: delayB }].sort((a, b) => a.delay - b.delay);
  return requests.map((request, index) => ({
    ...request,
    result: !protectWrite || index === 0 ? 'Confirmed' : 'Conflict',
  }));
}

export function locateAddress(address: number, pageSize: number, targetFrame: number) {
  const offset = address % pageSize;
  return { page: Math.floor(address / pageSize), offset, physical: targetFrame * pageSize + offset };
}
