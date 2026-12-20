## From tokens to a generated answer

A tokenizer converts text into token IDs from a fixed vocabulary. A token might represent a word, part of a word or punctuation. A language model estimates the distribution of the next token given the current sequence. Each generated token changes the input to the next step.

Greedy decoding picks the most probable next token. Sampling draws from the distribution, allowing variety even on repeated prompts. Neither strategy confirms that a claim is true. In a system with one shared context limit, budget for instructions, message formatting, retrieved text and generated tokens together.

## Worked example

1. Suppose a toy tokenizer encodes “Return books” as [Return, space, book, s]. The two words cost four tokens.
2. Assume the next token probabilities are 0.6 for “ today” and 0.4 for “ tomorrow”. Greedy decoding appends “ today”.
3. Given that prefix, assume a period has probability 0.8 and a comma 0.2. Greedy decoding appends a period. The model assigns probability 0.6 × 0.8 = 0.48 to this two-token continuation.
4. A less likely first choice could lead to a more likely later token. Greedy decisions only optimize one step at a time.

## Revision

**Common mistake** — A word count cannot establish token usage. Count the formatted request with the deployed tokenizer.

**Recall** — What changes after a token is appended? The prefix conditioning the next distribution.
