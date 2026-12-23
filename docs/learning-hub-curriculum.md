# Learning Hub curriculum audit and content format

## Existing curriculum

The checked-in catalog contains **22 subjects and 158 unique topic keys**. It produces 474 quiz prompts, 474 worked-example entries, 632 flashcards, 632 deep-note sections, 1,579 formula-sheet entries, and English and Hindi note fields for all 158 topics. Exam matching found 76 topics with at least one match and 191 matched entries. Matches point to taxonomy groups, and groups can overlap. These counts come from the repository baseline before any production admin overrides.

All legacy topics currently have the status `ready`. This status reflects the existence of structured fields. The new catalog’s `published` state requires reviewed lesson material.

| Existing subject slug | Topics | Topics with PYQ matches | Destination domain → course → modules |
|---|---:|---:|---|
| `discrete-mathematics` | 10 | 9 | Discrete Mathematics and Proofs → Discrete Mathematics → Logic and sets, structures, counting, graphs |
| `engineering-mathematics` | 10 | 7 | Mathematics for CS and AI → Applied Mathematics → Linear algebra, calculus, probability and statistics, numerical methods |
| `digital-logic` | 8 | 3 | Digital Logic and Architecture → Digital Logic → Data representation, combinational logic, sequential logic |
| `computer-organization-architecture` | 9 | 7 | Digital Logic and Architecture → Computer Architecture → Instruction execution, memory and storage, I/O and parallelism |
| `programming-c` | 7 | 5 | Programming and Paradigms → C Programming → Language foundations, memory and data representation, recursion |
| `data-structures` | 7 | 6 | Data Structures and Algorithms → Data Structures → Linear structures, trees and heaps, hashing and graphs |
| `algorithms` | 8 | 5 | Data Structures and Algorithms → Algorithms → Analysis, algorithm design, graph algorithms, complexity |
| `theory-of-computation` | 8 | 4 | Theory of Computation and Languages → Theory of Computation → Regular languages, context-free languages, computability |
| `compiler-design` | 7 | 5 | Theory of Computation and Languages → Compiler Design → Frontend, semantic translation, runtime and optimization |
| `operating-systems` | 8 | 5 | Operating Systems and Low-Level Programming → Operating Systems → Processes and concurrency, memory, files and I/O |
| `databases` | 9 | 7 | Databases and Storage → Relational Databases → Modeling and queries, schema design, transactions and storage |
| `computer-networks` | 9 | 8 | Networking and the Internet → Computer Networks → Foundations and links, routing, transport, applications |
| `software-engineering` | 4 | 0 | Software Engineering → Software Engineering Foundations → Process and design, testing and maintenance |
| `web-technologies` | 4 | 0 | Web, Mobile, and Interfaces → Web Foundations → HTTP, browser development, APIs |
| `ai-machine-learning` | 8 | 0 | Artificial Intelligence and Classical ML → AI and ML Foundations → Search and reasoning, classical ML, neural and generative AI survey, evaluation and deployment |
| `object-oriented-programming-design` | 6 | 0 | Programming and Paradigms → Object-Oriented Programming and Design → Object models, design principles and patterns, refactoring |
| `computer-graphics` | 6 | 0 | Specializations and Research → Computer Graphics → Graphics pipeline, transformations, rasterization and shading |
| `distributed-systems` | 6 | 0 | Distributed Systems, Cloud, and Reliability → Distributed Systems → Communication and clocks, consistency and consensus, distributed storage |
| `cybersecurity-cryptography` | 7 | 0 | Security, Privacy, and Cryptography → Security Foundations → Cryptography, identity and access, defensive software and networking |
| `cloud-computing-devops` | 6 | 0 | Distributed Systems, Cloud, and Reliability → Cloud and DevOps → Compute and containers, delivery and infrastructure, observability |
| `data-science-big-data` | 6 | 0 | Data Engineering, Analytics, and Search → Data Science and Data Engineering → Preparation and exploration, batch and streaming, analytics storage |
| `general-aptitude` | 5 | 5 | GATE and Interview Preparation → General Aptitude → Verbal, quantitative, analytical, and spatial practice |

Every existing topic belongs to the destination course in its row. Keep the existing topic together until its individual replacement is reviewed. Topics that cross domains, such as NLP and generative AI, can later link to deeper courses and appear in multiple paths.

### What to keep, expand, or replace

| Decision | Material |
|---|---|
| Keep | Subject and topic names, useful concept lists, local and server progress identities, bookmark identities, and existing exam practice links. |
| Expand | Turn subject overviews into ordered courses. Convert topic glossaries and diagrams into examples with explicit relationships. Verify individual video and reference targets before adding them to new lessons. |
| Replace as lessons are published | Templated written notes, revision notes, generic formula reminders, and quiz and example prompts that ask learners to name a concept or choose a study habit. Write subject-specific explanations, questions, solutions, and verified examples. |
| Retain in the original hub during migration | Current syllabus and subject APIs, text and PDF exports, mobile reading, and admin overrides. Add lesson-focused downloads after the lesson library is established. |

Core CS is the deepest part of the existing catalog. Terminal and Git, Python, AI evaluation, modern generative AI, mobile, and several advanced specializations need substantial new material. Video entries generated from search URLs are discovery aids. An individual video is reviewed before publication as a recommended resource.

### Compatibility map

- Existing topic identity is `<subject-slug>:<topic-slug>`. Preserve that exact string as the canonical lesson ID when turning an existing topic into its primary lesson. For example, `operating-systems:cpu-scheduling` keeps its identity if the title or course position changes.
- When a legacy topic becomes several lessons, the primary lesson keeps the existing ID. Additional lessons receive distinct IDs, and their checkpoints start independently.
- The existing web entry point is `/learning`. Web and mobile currently select topics in screen state. The existing subject and syllabus APIs use the current slugs. Add lesson deep links alongside them.
- Web local storage and mobile AsyncStorage use `learning-topic-progress` and `learning-topic-bookmarks` maps keyed by topic ID. The current server uses `users/{uid}/learning_progress/{topic_key}`, with `status`, `bookmarked`, and `updated_at`. Preserve those keys and fields.
- Mobile currently uses a preview API client without Firebase token injection. Treat mobile reading and local progress as existing behavior. Verify signed-in sync separately before claiming cross-device progress.
- Existing admin overrides are keyed by subject slug and by the same topic ID. Review and port applicable overrides when a topic moves to the published lesson library.
- Existing exam matches are heuristic taxonomy matches. Keep the current links available and verify direct lesson-to-paper or lesson-to-topic mappings before showing them as curated practice.

## Lesson format

Use **domain → course → module → lesson**. Stable IDs identify lessons independently of titles and display order. A course defines modules in reading order. Each module lists lesson IDs. Learning paths can reference those IDs across courses.

| Field | Rule |
|---|---|
| Identity | Use a stable `course-key:lesson-key` for a new lesson. Preserve a legacy topic ID for its primary replacement. Use separate URL segments for the two keys. |
| Status | `outlined`, `drafting`, `in-review`, or `published`. The learner-facing lesson reader serves published entries. |
| Orientation | Title, short description, level, estimated minutes, prerequisite IDs, and observable outcomes. |
| Material | Original Markdown prose with definitions, a worked example, and an edge case or comparison. Use code fences for commands or code and state the environment when outputs depend on it. |
| Practice | A task, optional hint, and an explained solution. Keep the solution collapsed when the learner opens the task. |
| Checkpoint | A prompt, choices where appropriate, a correct answer, and explanatory feedback. Track verified checkpoints separately from reading status. |
| Revision | Key definitions, common mistakes, formulas with assumptions where applicable, and recall prompts. |
| References | Optional links to verified primary material, projects, labs, papers, or exam questions. Use descriptive names. |

### Publication checks

1. Verify the lesson’s claims, example output, edge cases, and exercise solutions.
2. Verify identity uniqueness, prerequisite resolution, reading order, and valid links.
3. Confirm that the learner can attempt the exercise before revealing the solution.
4. Confirm that the lesson and its feedback load without an AI provider.
5. Confirm that a legacy replacement preserves its bookmark, progress, and linked practice.

### Terminal and Git Foundations

Computing Foundations → Terminal and Git Foundations is published as an eight-lesson course.

| Module | Lesson order |
|---|---|
| Working with Files | Find Your Way Around the Terminal → Read and Search Text Files → Combine Commands with Pipelines |
| Local Version Control | Stage Changes and Make a Git Commit → Read History and Undo a Commit → Branch, Merge, and Resolve a Conflict |
| Collaboration and Capstone | Share Work with a Git Remote → Deliver a Documentation Change |

The course uses practice files, a disposable repository, a local bare remote, and a peer clone. The capstone checks both clones for the same commit, the intended document, and clean working trees. The PowerShell, Bash, and Git examples were checked locally. The course sits alongside the legacy syllabus in the Learning Hub.

### First-release course sequence

The first release has 23 built-in lessons. The course catalog shows all four courses, and capstones link to the next course where applicable. Prerequisites guide the sequence and learners can open individual lessons directly.

| Order | Course | Lessons | Capstone |
|---|---|---:|---|
| 1 | Terminal and Git Foundations | 8 | Deliver a documentation change and verify it from a peer clone |
| 2 | Python Foundations | 6 | Read a study log, aggregate valid records, and report malformed rows |
| 3 | Problem Solving and Debugging | 4 | Reproduce, fix, and test a repeated-key aggregation bug |
| 4 | AI Foundations | 5 | Choose a threshold, compare it with a baseline, and explain held-out evaluation errors |

The first-release lessons use original explanations and examples, with a hint, solution, checkpoint, and revision notes in each lesson. The new Python examples and capstones were run locally. Chrome verification covered the course handoffs, saving and reloading progress, and checkpoint feedback. The browser used the local lesson API with simulated sign-in and progress storage.

### Discrete Mathematics and Proofs

The first core CS course adds 12 lessons across three modules.

| Module | Coverage |
|---|---|
| Logic, Quantifiers, and Proof | Propositional logic, predicate logic, direct and indirect proofs, induction, and loop invariants |
| Sets, Functions, and Algebraic Structures | Set operations and countability, equivalence relations, partial orders and lattices, functions and inverses, and modular operations |
| Counting, Recurrences, and Graphs | Counting rules, recurrences and generating functions, graphs and trees, and a dependency-scheduling capstone |

The ten legacy discrete mathematics topic IDs identify their full lessons. This preserves the lookup key used by the existing progress and bookmark APIs. Legacy topics expose an **Open full lesson** link alongside their previous-year question matches. The induction and capstone lessons have new IDs.

The capstone verifies candidate schedules in Python and uses a finite-graph argument to explain why a cycle makes scheduling impossible. Local checks enumerated all four-task schedules, tested the worked counting examples, and verified the legacy-topic handoff and checkpoint in Chrome with simulated sign-in.

### Data Structures and Algorithms

These two core CS courses each add ten lessons. The discrete mathematics capstone links to Data Structures, and the Data Structures capstone links to Algorithms.

| Course | Coverage | Capstone |
|---|---|---|
| Data Structures | Arrays, stacks, queues, linked lists, tree traversals and balance, heaps, hash tables, tries, graph representations and traversal, disjoint sets | Filter repeated event IDs using a deque and set with a bounded window |
| Algorithms | Asymptotic and amortized analysis, recurrences, search and sorting, divide and conquer, greedy methods, dynamic programming, backtracking and randomized choice, graph algorithms, reductions and complexity classes | Optimize a study plan under a time budget and compare results with exhaustive search |

The seven existing Data Structures topic IDs and eight existing Algorithms topic IDs still identify the corresponding full lessons. The same IDs connect the legacy topic list, bookmarks, and reading status. Local checks ran the 19 Python examples, compared capstone results with independent references on 100 seeded inputs, and verified all 20 lesson responses and 15 legacy topic links.

## December 2026 course library

Open **Learning → Course Library & GATE** to choose among eight paths or take the optional diagnostic. The main Hub search can forward a query to the course library. The course search covers published material, including aliases, examples and formulas. Search queries return summaries. Opening a lesson fetches its material and answer key.

The original seven courses remain in `backend/app/data/learning_library/catalog.json`. Each additional course has a `course.json` in its own directory alongside the Markdown files. The loader combines these before checking identifiers, prerequisite cycles, published status, exercise fields, required sections and app links. Restart the API after changing the cached catalog.

| Course | Lessons | Final assessment |
|---|---:|---|
| Terminal and Git Foundations | 8 | Capstone — Deliver a Documentation Change |
| Python Foundations | 6 | Capstone — Summarize a Study Log |
| Problem Solving and Debugging | 4 | Capstone — Diagnose a Wrong Total |
| AI Foundations | 5 | Capstone — Evaluate a Simple Classifier |
| Discrete Mathematics and Proofs | 12 | Capstone — Validate a Dependency Schedule |
| Data Structures | 10 | Capstone — Filter Duplicate Events in a Bounded Window |
| Algorithms | 10 | Capstone — Optimize a Study Plan Under a Time Budget |
| From Logic Gates to Accelerators | 5 | Choose a processor for an image filter |
| Search, prediction and model evaluation | 6 | Choose a review threshold and audit errors |
| From Bits to Running Programs | 4 | Capstone · Diagnose a truncated record |
| Build and Evaluate a Search Pipeline | 5 | Audit a search release |
| From Tables to Durable Transactions | 5 | Design a multi-branch lending service |
| Neural networks, attention and control | 6 | Evaluate a simulated robot policy |
| Operate a Reliable Job Service | 5 | Run a queue incident drill |
| Build a Grounded Library Assistant | 6 | Audit a source-grounded assistant |
| Mathematics for model fitting | 6 | Audit a gradient descent update |
| Follow a Request Across the Internet | 5 | Diagnose a slow service behind a proxy |
| Operating Systems in Action | 5 | Trace a file write inside a virtual machine |
| Operate a Review Queue Responsibly | 5 | Write a release and review decision |
| Programming Across Languages | 5 | Capstone · Concurrent aggregation in Go |
| Computing Electives and Research Methods | 8 | Read a paper and design a replication |
| Protect a Private Study Journal | 4 | Audit a privacy-preserving activity log |
| Maintain a Room Booking Service | 4 | Review a change before release |
| Machines, Languages and Translation | 5 | Capstone · Compile a tiny expression language |
| Build a Reading List Across Devices | 4 | Reconcile an offline edit |

### Reader state and corrections

The original topic keys still hold reading status and bookmarks. Checkpoints use a separate `checkpoint:<lesson ID>` record. Lab completion is self-reported and stored per activity. Project Studio milestones remain local to the signed-in user's device. Mobile downloads store a snapshot including practice and solutions. Remove and download a lesson again to refresh a saved copy.

In **Admin Content → Lesson corrections**, enter an array with one entry per lesson. Each entry needs a published `lesson_id`, a plain-text `note` and a boolean `reviewed`. Save a draft with `false`. After review, save with `true` to show the correction above the published material. Remove the entry after incorporating the correction into the source. The service falls back to the original lesson when the annotation store is unavailable.

### Release checks

- Chrome exercised all eight paths and verified that they collectively link to all 25 courses. It rendered all 148 lessons and opened each solution at a 390-pixel viewport. The browser used local catalog data, simulated authentication and progress, and blocked external requests.
- The diagnostic, alias search, bookmark, reading progress, checkpoint, next lesson and resume flow were exercised together. API tests independently cover all lesson responses, legacy progress, tutor context and correction visibility.
- Mobile TypeScript and a simulated offline restart, reopen and removal passed. No physical device, live account or live tutor was used.
- The compact courses combine related topics. The electives are an overview. Content checks included selected calculations and examples. The Go function and illustrative C fragments were reviewed without local compilers. HTTPS references receive syntax checks, with external availability unverified.
