## Write a release and review decision

Governance assigns responsibility for what a model may do, how its effects are checked and who can stop it. Record intended use, excluded uses, measured limits, model version and review date. A human reviewer needs relevant context, time and authority to override the recommendation.

Minimize stored information. For a queue audit, a restricted record might hold a random case ID, model version, decision, review outcome and timestamp. A linkable ID can still identify someone through another system. Limit access and retention and test deletion.

## Worked example

1. A trial uses version Q3 only to suggest queue priority. Operators can promote a case and users can request review. A shift lead owns escalation.
2. A local trial rule requires at most 10% missed urgent cases in each channel and a tested rollback. Channel A misses 1 of 20 and channel B misses 3 of 20.
3. The rates are 5% and 15%. Pause the rollout, restore Q2 with its transform, and send affected cases for manual review.
4. Replay known examples to confirm recovery. Record the decision and schedule a fresh evaluation after correcting the issue.

## Revision

**Common mistake** — A human approval button offers little protection if reviewers cannot examine evidence or change the outcome.

**Recall** — Who should be able to pause a rollout? A named owner with an actionable rollback procedure.

## Acceptance checks

Document a release decision, privacy controls, escalation owner and recovery test. Compare your result with the explained solution and justify any differences.
