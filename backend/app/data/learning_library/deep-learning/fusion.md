## Align speech, text and vision

A speech encoder can transform short windows of audio into vectors. A vision encoder does the same for frames, and a language encoder represents words or subwords. Multimodal fusion combines these representations. Concatenation is simple but sensitive to timing and missing inputs. Cross-attention can learn associations at higher computational cost.

## Worked example

For a captioning task, audio windows start every 20 ms and video frames every 40 ms from a shared clock.

1. For the half-open video interval [80, 120) ms, select audio starts 80 and 100.
2. Average the two 4-dimensional audio vectors. Concatenate with a 6-dimensional image vector to obtain ten features.
3. Compare caption quality on the same clips with audio muted to estimate reliance on audio.

## Revision

**Common mistake** — A text transcript containing the target caption can leak the answer if unavailable during deployment.

**Recall** — Why use half-open intervals? A boundary time belongs to exactly one interval.
