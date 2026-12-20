# Learning Hub implementation checklist

Build a built-in Computer Science and AI library in the existing Learning Hub. Each published lesson teaches the topic directly through original explanations, worked examples, practice, and solutions. Lessons and solutions load independently of the AI provider.

Check off a lesson, course, or implementation task after it meets the relevant acceptance checks below. Keep the next unchecked item visible as work progresses.

## December 2026 local release

The course library now has **25 courses and 148 lessons**, including 18 new compact courses. The domain checks below indicate introductory or applied coverage in this release. Some topics share a lesson. The specializations course surveys several electives. The checklists at the end are reusable templates.

Chrome opened every lesson and solution with external requests blocked. Browser sign-in and progress were simulated. Device testing, live tutor quality, live Firestore writes and compiling the Go example remain unverified. See [release checks and course inventory](docs/learning-hub-curriculum.md#december-2026-course-library).

## First milestone

- [x] Audit and map the existing curriculum and learner progress. [Audit and compatibility map](docs/learning-hub-curriculum.md#existing-curriculum)
- [x] Define the lesson format, curriculum hierarchy, and publishing checks. [Lesson format](docs/learning-hub-curriculum.md#lesson-format)
- [x] Build one end-to-end foundational lesson in the existing Learning Hub. The pilot includes Find Your Way Around the Terminal and Read and Search Text Files.
- [x] Verify that a learner can open the lesson, follow a worked example, attempt an exercise, reveal the solution, save progress, and continue to the next lesson with the AI provider unavailable. Checked in Chrome with the local content API and simulated sign-in and progress storage.
- [x] Publish the first complete foundational sequence and the initial AI Foundations lessons. [First-release courses](docs/learning-hub-curriculum.md#first-release-course-sequence)

## Implementation sequence

### 1. Audit the current hub

- [x] Inventory the existing subjects, topics, quizzes, notes, progress keys, bookmarks, downloads, and exam links.
- [x] Map existing topics to the new curriculum hierarchy.
- [x] Identify which materials to retain, expand, or replace with subject-specific lessons.
- [x] Record stable lesson IDs and mappings for existing links, bookmarks, and progress.
- [x] Keep existing study materials accessible during the rollout.

### 2. Build the content library

- [x] Define the hierarchy from domain to course to module to lesson.
- [x] Store original explanations and worked examples in versioned Markdown. [First lessons](backend/app/data/learning_library/terminal-and-git)
- [x] Validate lesson metadata, prerequisites, exercises, references, and app integrations.
- [x] Support Foundations, Applied, and Advanced levels where useful.
- [x] Track content status as outlined, drafting, in review, or published.
- [x] Adapt the existing admin flow for reviewed corrections.
- [x] Store curriculum content separately from each learner’s notes and progress.

### 3. Update the Learning Hub

- [x] Add course and module browsing, stable lesson URLs, and previous and next lesson navigation.
- [x] Load catalog summaries first and fetch full lessons on demand.
- [x] Search titles, aliases, explanations, formulas, and examples.
- [x] Add prerequisites, related lessons, bookmarks, and resume navigation.
- [x] Track reading progress separately from completed checkpoints, labs, and projects.
- [x] Add ordered learning paths and an optional starting-point diagnostic.
- [x] Connect the AI tutor to the current lesson and have responses reference lesson sections.
- [x] Link lessons to Project Studio milestones, GitHub Analyzer, Technology Workbench labs, and relevant GATE practice.
- [x] Update mobile reading and downloads to use the shared curriculum.
- [x] Verify navigation, search, existing progress migration, and the AI-unavailable reading flow.

### 4. Publish the first courses

- [x] Terminal and Git foundations. Eight lessons across three modules, with a verified two-clone Git capstone.
- [x] Python foundations. Six lessons, ending in a verified study-log command-line script.
- [x] Problem solving and debugging. Four lessons, ending in a reproduction, fix, and regression test.
- [x] AI Foundations covering datasets, baselines, train/validation/test splits, and evaluation. Five lessons, ending in a held-out classifier evaluation.
- [x] Add exercises, solutions, and a checkpoint for each first-release module. All 23 lessons include them.
- [x] Verify the full first-release learner journey end to end. Checked all lesson APIs, ran the new Python examples, and verified course handoffs, progress reload, and an AI checkpoint in Chrome with simulated sign-in and progress storage.

### 5. Expand the curriculum

- [x] Publish core CS courses in prerequisite order.
- [x] Publish software engineering, data, cloud, systems, and reliability courses.
- [x] Publish classical ML, deep learning, generative AI, and production ML courses.
- [x] Publish advanced electives and research courses in course-sized batches.
- [ ] Continue reviewing changing tools and APIs. The current release uses mostly version-independent examples. External links and evolving third-party behavior still need periodic review.

## A–Z curriculum coverage

Check off a domain when its agreed set of courses has been published and reviewed.

- [x] **Computing foundations** — binary and hex, number and text representation, files and processes, terminal, Git, debugging, and how programs run.
- [x] **Programming and paradigms** — Python, C, JavaScript/TypeScript, types, functions, modules, recursion, exceptions, memory, OOP, functional programming, concurrency, and runtimes. Add Java, Go, or Rust as language tracks.
- [x] **Discrete mathematics and proofs** — 12 lessons covering logic, sets, relations, functions, induction, invariants, algebraic structures, combinatorics, graphs, trees, and recurrences, ending in a dependency-scheduling capstone. [Course and compatibility notes](docs/learning-hub-curriculum.md#discrete-mathematics-and-proofs)
- [x] **Mathematics for CS and AI** — linear algebra, calculus, probability, statistics, optimization, gradient descent, and numerical computing.
- [x] **Data structures and algorithms** — 20 lessons across two courses, covering arrays, lists, stacks, queues, maps, heaps, trees, tries, disjoint sets, graphs, sorting, searching, greedy methods, dynamic programming, backtracking, randomization, and complexity. [Course and verification notes](docs/learning-hub-curriculum.md#data-structures-and-algorithms)
- [x] **Theory of computation and languages** — automata, regular languages, grammars, computability, reductions, complexity classes, parsing, type systems, interpreters, and compilers.
- [x] **Digital logic and architecture** — Boolean logic, circuits, assembly, instruction sets, pipelines, caches, multicore systems, GPUs, and accelerators.
- [x] **Operating systems and low-level programming** — processes, threads, scheduling, synchronization, deadlocks, virtual memory, filesystems, permissions, I/O, and virtualization.
- [x] **Networking and the internet** — layering, IP, routing, TCP/UDP, DNS, HTTP, TLS, sockets, proxies, load balancing, and troubleshooting.
- [x] **Databases and storage** — modeling, SQL, indexes, query plans, transactions, isolation, recovery, replication, sharding, and major storage models.
- [x] **Software engineering** — requirements, design, APIs, testing, code review, refactoring, documentation, accessibility, performance, and codebase navigation.
- [x] **Web, mobile, and interfaces** — browser foundations, HTML/CSS, frontend state, backend APIs, authentication, mobile architecture, offline sync, and usability.
- [x] **Distributed systems, cloud, and reliability** — replication, consensus, consistency, queues, caching, retries, idempotency, containers, CI/CD, observability, capacity planning, and incident response.
- [x] **Security, privacy, and cryptography** — threat modeling, trust boundaries, authentication, authorization, secure coding, cryptographic primitives, key management, privacy engineering, and defensive labs.
- [x] **Data engineering, analytics, and search** — schemas, pipelines, warehouses, streaming, orchestration, data quality, visualization, indexing, ranking, embeddings, and recommender systems.
- [x] **Artificial intelligence and classical ML** — state-space search, constraints, planning, uncertainty, data preparation, regression, classification, ensembles, clustering, evaluation, calibration, and error analysis.
- [x] **Deep learning and AI subfields** — networks, backpropagation, regularization, CNNs, sequence models, attention, transformers, vision, NLP, speech, multimodal learning, reinforcement learning, and robotics.
- [x] **Generative AI and LLM engineering** — tokenization, generation, fine-tuning concepts, structured outputs, embeddings, RAG, tool use, agents, evaluation, prompt injection defenses, inference, and serving.
- [x] **Production ML and responsible AI** — reproducibility, dataset and model versioning, deployment, drift, monitoring, fairness, interpretability, privacy, human review, and governance.
- [x] **Specializations and research** — graphics, games, HCI, embedded systems, IoT, real-time systems, parallel and scientific computing, formal methods, bioinformatics computing, and quantum computing. Include paper reading, benchmarking, and experiment design.

## Learning paths

- [x] **Start from Zero** — terminal and Git → Python → debugging → data structures → SQL and HTTP. Build and test a small app.
- [x] **Core Computer Science** — discrete math → algorithms → architecture → OS → databases → networks → distributed systems. Build a small database or network service.
- [x] **Software Engineering** — programming → APIs and interfaces → testing → deployment → reliability. Ship a documented app with tests.
- [x] **AI and Machine Learning** — Python and math → data and evaluation → classical ML → deep learning → specialization. Train a model and write an error analysis.
- [x] **Generative AI Engineering** — ML and transformers → retrieval → structured outputs and tools → evaluation → deployment. Build a source-grounded assistant with an evaluation set.
- [x] **Data and Search Engineering** — SQL → pipelines → indexing → ranking → evaluation. Build a searchable collection and measure relevance.
- [x] **Systems, Cloud, and Reliability** — OS and networking → concurrency → queues → deployment → observability. Operate a job service and practice recovery.
- [x] **GATE and Interview Preparation** — reuse relevant lessons and add previous-year questions, timed practice, revision, and project-based interview prompts.

## Checklist for each lesson

Copy this checklist into the work item for each lesson.

- [ ] Name the prerequisites, estimate study time, and define what the learner will be able to do.
- [ ] Write an original, subject-specific explanation with definitions, uses, and trade-offs.
- [ ] Include a step-by-step worked example and a relevant edge case or comparison.
- [ ] Add a practice task with a hint and an explained solution.
- [ ] Add a checkpoint and revision material with key definitions, common mistakes, and recall cards.
- [ ] State the assumptions for every formula or result used.
- [ ] Link to a relevant lab, project, repository, paper, or exam question where it fits.
- [ ] Check technical claims, verify runnable examples, and confirm that prerequisites and links resolve.
- [ ] Preview the rendered lesson and check that it opens with the AI provider unavailable.

## Checklist for each course

- [ ] Modules form a continuous path with clear prerequisites and outcomes.
- [ ] Required lessons have passed the lesson checklist.
- [ ] A final assessment or project demonstrates the course outcomes.
- [ ] The course is reachable through browsing, search, and the relevant learning paths.
- [ ] Learners can bookmark a lesson, save progress, and resume.
