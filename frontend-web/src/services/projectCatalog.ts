export interface Milestone {
  id: string;
  title: string;
  outcome: string;
  checks: string[];
  hint: string;
}

export interface StudioProject {
  id: string;
  title: string;
  track: string;
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  hours: number;
  brief: string;
  skills: string[];
  prerequisites: string;
  stretch: string;
  milestones: Milestone[];
}

export const projects: StudioProject[] = [
  {
    id: 'lost-and-found',
    title: 'Campus Lost & Found',
    track: 'Full stack',
    level: 'Beginner',
    hours: 12,
    brief: 'Help students post an item, search for a match, and close the listing when it is returned.',
    skills: ['HTTP', 'SQL', 'Authentication', 'Deployment'],
    prerequisites: 'Basic HTML and JavaScript or Python. Use a framework you want to learn.',
    stretch: 'Add photo uploads and duplicate listing suggestions. Set a size limit and handle upload failures.',
    milestones: [
      { id: 'listings', title: 'Model and create listings', outcome: 'A listing records whether an item was lost or found, its description, and where it was seen.', checks: ['A valid submission creates a listing and survives a restart.', 'A missing title returns a readable validation error.'], hint: 'Start with a single listings table and write one test around invalid input.' },
      { id: 'find', title: 'Build search and filters', outcome: 'Students can narrow results by listing type and location.', checks: ['Filters work together and remain selected after editing the query.', 'The no-results view tells the user how to broaden the search.'], hint: 'Define query parameters first and use parameterized database queries.' },
      { id: 'ownership', title: 'Enforce ownership and deploy', outcome: 'Students can manage their own listings on a deployed app.', checks: ['A second account cannot edit or close the first account’s listing.', 'The README explains local setup and the deployed app has a health check.'], hint: 'Check ownership in the API handling the change, then verify with two accounts.' },
    ],
  },
  {
    id: 'personal-search',
    title: 'Search Engine for Your Notes',
    track: 'Data engineering',
    level: 'Intermediate',
    hours: 14,
    brief: 'Index a folder of Markdown notes and rank results for a query with excerpts.',
    skills: ['Text processing', 'Inverted indexes', 'Ranking', 'Evaluation'],
    prerequisites: 'Comfort with maps, sets, reading text files, and unit tests.',
    stretch: 'Add incremental indexing and measure how query latency changes as the collection grows.',
    milestones: [
      { id: 'index', title: 'Build an index', outcome: 'Map normalized terms to the documents that contain them.', checks: ['Mixed case and punctuation produce the expected tokens.', 'An index built twice from the same inputs produces the same search results.'], hint: 'Start with one map per term and a term count per document.' },
      { id: 'ranking', title: 'Rank and explain results', outcome: 'Each result shows a relevant excerpt and its document title.', checks: ['A rare query word can move a relevant result above a less relevant result.', 'An empty query and an unmatched query each have clear behavior.'], hint: 'Compare term frequency against document frequency on a small hand-labeled dataset.' },
      { id: 'measure', title: 'Evaluate search quality', outcome: 'Run a repeatable evaluation against representative searches.', checks: ['At least ten labeled queries are checked by one command.', 'The README records a baseline, one change, and the resulting measurement.'], hint: 'Try precision at five or reciprocal rank. Include queries with several sensible answers.' },
    ],
  },
  {
    id: 'job-queue',
    title: 'Background Job Queue',
    track: 'Backend',
    level: 'Advanced',
    hours: 20,
    brief: 'Accept jobs over HTTP, process them with workers, and make failures recoverable.',
    skills: ['Workers', 'Retries', 'Idempotency', 'Observability'],
    prerequisites: 'Experience writing an API, using a database, and testing parallel requests.',
    stretch: 'Add a dead-letter view, worker health metrics, and a command that redrives failed jobs.',
    milestones: [
      { id: 'worker', title: 'Queue and process work', outcome: 'An API returns a job ID and a worker picks up the task later.', checks: ['An accepted job can finish after the API process restarts.', 'Two workers cannot simultaneously claim the same pending job.'], hint: 'Use an atomic claim and a state transition rather than a read followed by an unconditional write.' },
      { id: 'retries', title: 'Recover from failures', outcome: 'Transient failures retry and permanently failed jobs can be inspected.', checks: ['Retries back off and stop at a fixed maximum.', 'A worker failure after a side effect does not repeat the effect on retry.'], hint: 'Use a stable idempotency key and record the result where the side effect occurs.' },
      { id: 'operate', title: 'Observe and test operations', outcome: 'A maintainer can understand queue depth, failed jobs, and processing time.', checks: ['The test suite covers a dropped worker and a duplicate request.', 'A runbook explains how to inspect and restart jobs.'], hint: 'Start with structured logs carrying the same job ID at every transition.' },
    ],
  },
  {
    id: 'whiteboard',
    title: 'Collaborative Whiteboard',
    track: 'Frontend',
    level: 'Advanced',
    hours: 22,
    brief: 'Two people can draw on a shared canvas and reconnect without losing the shared state.',
    skills: ['WebSockets', 'Rendering', 'Shared state', 'Reconnection'],
    prerequisites: 'Comfort with JavaScript, event-driven UI, and a small server.',
    stretch: 'Add awareness indicators or undo that affects only the author’s strokes.',
    milestones: [
      { id: 'canvas', title: 'Record strokes', outcome: 'Pointer input produces a representation that can be replayed.', checks: ['A stroke renders consistently at two viewport sizes.', 'Replaying stored strokes produces the same drawing.'], hint: 'Store points in normalized coordinates and keep drawing separate from input handling.' },
      { id: 'sync', title: 'Synchronize rooms', outcome: 'Users in the same room see consistent updates.', checks: ['Two browser sessions see each other’s strokes.', 'A different room receives no events from the first room.'], hint: 'Assign event IDs on the server before broadcasting and preserve order within each room.' },
      { id: 'reconnect', title: 'Recover after disconnect', outcome: 'Reconnecting users catch up on the current drawing.', checks: ['A reconnect restores strokes drawn while the client was away.', 'Receiving the same event twice does not render it twice.'], hint: 'Combine a snapshot with a cursor for later events.' },
    ],
  },
  {
    id: 'mini-database',
    title: 'Mini Database',
    track: 'Systems',
    level: 'Advanced',
    hours: 25,
    brief: 'Implement a persistent key-value store and explain the tradeoffs of its storage format.',
    skills: ['File I/O', 'Data structures', 'Recovery', 'Benchmarking'],
    prerequisites: 'Comfort with binary or structured formats, file I/O, and data structures.',
    stretch: 'Add a write-ahead log or an on-disk tree index and compare the implementation tradeoffs.',
    milestones: [
      { id: 'storage', title: 'Persist records', outcome: 'A CLI supports get and put operations across process restarts.', checks: ['Updating a key returns the newest value after a restart.', 'Reading an absent key has a distinct result from reading an empty value.'], hint: 'An append-only file gives you a simple place to begin.' },
      { id: 'recovery', title: 'Recover and compact', outcome: 'The store can handle incomplete writes and remove outdated versions.', checks: ['A truncated trailing record preserves previous complete records.', 'Compaction preserves the latest value for each key.'], hint: 'Write compacted data to a separate file and swap it in only when complete.' },
      { id: 'benchmark', title: 'Measure the storage design', outcome: 'Compare cold and warm reads under repeatable workloads.', checks: ['The benchmark records dataset size and command-line settings.', 'The writeup explains one measured limitation and a possible alternative.'], hint: 'Measure sequential writes and randomized reads independently.' },
    ],
  },
  {
    id: 'deploy-status',
    title: 'Deploy a Status Monitor',
    track: 'Cloud',
    level: 'Intermediate',
    hours: 10,
    brief: 'Deploy a service that tracks the health of your own apps and records recent checks.',
    skills: ['Configuration', 'Health checks', 'Containers', 'Rollback'],
    prerequisites: 'A basic web API and familiarity with a terminal.',
    stretch: 'Add an authenticated status dashboard and an alert that requires consecutive failures.',
    milestones: [
      { id: 'health', title: 'Implement health and history', outcome: 'Record the result and duration of checks against configured services.', checks: ['A slow or unavailable service produces a recorded failure.', 'An operator can see the difference between slow and down.'], hint: 'Use a fixed timeout and configure endpoints as an operator.' },
      { id: 'release', title: 'Deploy a repeatable release', outcome: 'The same build can be deployed with environment-specific configuration.', checks: ['The service starts from the documented build command.', 'The health endpoint reports readiness after startup.'], hint: 'Keep credentials in environment variables and record the version in startup logs.' },
      { id: 'rollback', title: 'Practice an incident and rollback', outcome: 'Simulate a bad release in a test environment and restore service.', checks: ['The runbook records how to recognize the failure.', 'A previous release can be restored and passes the health check.'], hint: 'Keep the previous build identifier handy and write down what to verify after restoring.' },
    ],
  },
  {
    id: 'paper-prototype',
    title: 'Reproduce a Ranking Experiment',
    track: 'Applied AI',
    level: 'Intermediate',
    hours: 16,
    brief: 'Pick a published ranking method, reproduce one claim on a small dataset, and compare it to a baseline.',
    skills: ['Paper reading', 'Evaluation', 'Statistics', 'Reproducibility'],
    prerequisites: 'Basic Python and comfort reading tables or plots in a paper.',
    stretch: 'Vary one assumption and document which datasets or query types change the outcome.',
    milestones: [
      { id: 'spec', title: 'Extract a testable claim', outcome: 'Define what result you expect and how to measure it.', checks: ['A paper section supports the chosen claim.', 'The baseline, dataset, and metric are specified.'], hint: 'Choose a single table row or comparison that you can reproduce at small scale.' },
      { id: 'run', title: 'Implement the comparison', outcome: 'Run the same evaluation data through the baseline and the paper method.', checks: ['The main experiment runs from one command.', 'Random settings and dataset preparation are documented.'], hint: 'Write a hand-checkable example before scaling up.' },
      { id: 'interpret', title: 'Report the result and limits', outcome: 'Compare observations to the paper and explain known differences.', checks: ['Report the same metric for both implementations.', 'Document one limitation of the experiment and what a larger run would test.'], hint: 'Keep measured results, uncertainties, and hypotheses in separate paragraphs.' },
    ],
  },
];
