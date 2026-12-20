## Audit a source-grounded assistant

Build a paper prototype with three stages. Retrieve an authorized passage, extract a supported fact, then return an answer and passage ID or abstain. Freeze the test questions, expected evidence and scoring rule before comparing changes.

For single-source questions, retrieval hit rate at k is the fraction of answerable questions whose expected passage appears among the first k results. Score abstention separately on unanswerable questions. A system that declines everything can otherwise look safe without helping readers.

## Worked example

1. Passage A says East opens at 9. Passage B says West opens at 10. Neither lists holiday hours.
2. On East, the system retrieves A and answers 9 with A. On West, it retrieves A and answers 9 with A. On holiday hours it declines.
3. Top-one hit rate is 1/2 and correct abstention is 1/1. Only one of the two answers applies to the requested branch.
4. Filter by branch and rerun on fresh questions. Keep the holiday case as a regression check. Three observations are insufficient to establish production reliability.

## Revision

**Common mistake** — Reporting only answered cases hides refusals and unsupported guesses.

**Recall** — How can you isolate a retrieval failure? Supply the correct passage and repeat the answer stage.

## Acceptance checks

Build an evidence table, score retrieval and abstention, and identify a release blocker. Compare your result with the explained solution and justify any differences.
