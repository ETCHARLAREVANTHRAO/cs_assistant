## Compare scheduling policies

On a single core, first come first served (FCFS) lets a CPU burst finish before another begins. Round robin puts an unfinished job at the queue tail after a time quantum. Shorter turns can improve responsiveness but increase switching overhead.

Response is the delay until first execution. Turnaround runs from arrival to completion. For CPU-only jobs with zero scheduling overhead, waiting equals turnaround minus CPU service. A blocked job also spends time outside the ready queue.

## Worked example

A and B arrive together at time 0 in that order. They need 5 and 2 time units. Ignore switching cost.

1. FCFS runs A until 5 then B until 7. B waits 5.
2. With quantum 2, run A from 0 to 2, B from 2 to 4 and A from 4 to 7 across two turns.
3. A waits 7 − 5 = 2. B waits 4 − 2 = 2. Mean waiting falls from 2.5 to 2, although A finishes later.

## Revision

**Common mistake** — Using the first dispatch time as the total wait after preemption.

**Recall** — When does response end? At first dispatch.
