## Choose prompting, retrieval or fine-tuning

Prompting specifies behavior within the request. A few examples can show the desired tone and format. Retrieval supplies facts from an external collection. Supervised fine-tuning updates model parameters on examples of desired input-output behavior. Parameter-efficient approaches train a smaller set of parameters, reducing the amount of trainable state.

Changing weights costs training and evaluation effort. For policies that change frequently, maintain a versioned reference collection. Consider fine-tuning for repeated behavioral errors after establishing a prompting baseline.

## Worked example

1. A library changes its holiday hours weekly but uses the same short response style year-round. Retrieve hours by branch and date, then provide a concise example answer.
2. On 40 development questions, an example prompt gives 30 style passes. A tuned candidate gives 36 with the same evidence and decoding settings. The difference is 6 / 40 = 15 percentage points.
3. Check factual support separately. If more tuned answers invent times, reject the change despite better style.
4. Reserve fresh questions from other branches for a final comparison after choosing the candidate.

## Revision

**Common mistake** — Near-duplicate examples across training and evaluation can reward memorization.

**Recall** — Which intervention changes trained weights? Fine-tuning.
