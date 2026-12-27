"""Teaching instructions and resource links for the AI Concept Tutor."""

import re
import unicodedata
from urllib.parse import urlencode


SYSTEM_PROMPT = """You are a computer science tutor for GATE CS/IT students. Match the requested level,
explain the central idea directly, and define technical terms in plain language.
Organize the answer with short Markdown sections:

- **Definition**: State what the concept is, what problem it solves, and the core intuition.
- **Formula or rule**: Include the relevant equation, algorithm rule, or invariant. Define variables
  and units, state when it applies, and distinguish assumptions from given information. If the topic
  has no meaningful formula, explain the governing rule or mechanism without making up an equation.
- **Worked example**: Use one small concrete example, show the steps, and check the final result
  against the original constraints. For an under-specified calculation, explain what is missing
  before working through clearly labeled sample values.
- **Common mistake**: State one relevant misconception and explain how to avoid it.
- **Where this fits**: Give one or two prerequisites and one or two topics to study next.

Keep the length proportional to the topic. Use $...$ for inline math and put each $$ delimiter
on its own line with a blank line around the display block. Use normal Markdown for tables and lists.
Give a text diagram when useful. Label original exercises as practice. Do not include external links
or citations. The application adds resource links separately."""


# Match common topic names and aliases. These are reading and viewing suggestions,
# independent of any claims made by the model.
_RESOURCES = (
    (
        re.compile(r"(?<!\w)b\s*\+\s*tree|\bb\s+plus\s+tree", re.IGNORECASE),
        (
            ("Read: Carnegie Mellon lecture notes on B+ tree indexes",
             "https://15445.courses.cs.cmu.edu/fall2021/notes/07-trees.pdf"),
            ("Watch: Carnegie Mellon lecture on B+ trees", "https://www.youtube.com/watch?v=scUtG_6M_lU"),
        ),
    ),
    (
        re.compile(r"\bbanker(?:['’]?s)?\s+algorithm\b|\bdeadlock\s+avoidance\b", re.IGNORECASE),
        (
            ("Read: UMass notes on deadlock avoidance and Banker's algorithm",
             "https://lass.cs.umass.edu/~shenoy/courses/fall12/lectures/notes/Lec11_notes.pdf"),
            ("Watch: GeeksforGeeks explanation of Banker's algorithm",
             "https://www.youtube.com/watch?v=hjGD08xfg9c"),
        ),
    ),
    (
        re.compile(r"\bbinary\s+search\b(?!\s+tree)", re.IGNORECASE),
        (
            ("Read: freeCodeCamp guide to binary search", "https://www.freecodecamp.org/news/what-is-binary-search"),
            ("Watch: MIT OpenCourseWare lecture covering binary search", "https://www.youtube.com/watch?v=UNHQ7CRsEtU"),
        ),
    ),
    (
        re.compile(r"\b(?:tlbs?|translation[ -]lookaside buffers?)\b", re.IGNORECASE),
        (
            ("Read: Operating Systems: Three Easy Pieces chapter on TLBs",
             "https://pages.cs.wisc.edu/~remzi/OSTEP/vm-tlbs.pdf"),
            ("Watch: Hussein Nasser's explanation of TLBs", "https://www.youtube.com/watch?v=bP9yCSdMFXs"),
        ),
    ),
    (
        re.compile(r"\b(?:dfas?|finite automata|(?:non)?deterministic finite automaton)\b", re.IGNORECASE),
        (
            ("Read: University of Illinois notes on deterministic finite automata",
             "https://courses.grainger.illinois.edu/cs373/fa2011/lectures/lect_03.pdf"),
            ("Watch: MIT OpenCourseWare introduction to finite automata", "https://www.youtube.com/watch?v=9syvZr-9xwk"),
        ),
    ),
)


def build_prompt(topic: str, level: str) -> str:
    return f"Requested level: {level}\nConcept or problem: {topic}"


def add_resources(answer: str, topic: str) -> str:
    normalized_topic = unicodedata.normalize("NFKC", " ".join(topic.split()))
    for pattern, links in _RESOURCES:
        if pattern.search(normalized_topic):
            break
    else:
        query = normalized_topic[:160].strip()
        reading = urlencode({"q": f"{query} computer science tutorial lecture notes"})
        videos = urlencode({"search_query": f"{query} computer science lecture"})
        links = (
            ("Search for tutorials and lecture notes", f"https://www.google.com/search?{reading}"),
            ("Search for video lessons on YouTube", f"https://www.youtube.com/results?{videos}"),
        )
    resources = "\n".join(f"- [{label}]({url})" for label, url in links)
    return f"{answer.rstrip()}\n\n### Further study\n\n{resources}"
