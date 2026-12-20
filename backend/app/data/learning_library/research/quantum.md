## Quantum computing and interference

An ideal pure qubit has two complex amplitudes whose squared magnitudes sum to one. Measurement in the computational basis returns zero or one with the corresponding probabilities. For real amplitudes a and b, a Hadamard gate maps them to ((a+b)/√2, (a−b)/√2).

Signs can change later interference even when present measurement probabilities agree. The following calculation assumes isolated qubits, ideal gates and no intermediate measurement.

## Worked example

1. Begin with amplitudes (1,0). One Hadamard gives (1/√2,1/√2).
2. An immediate measurement would give equal probabilities.
3. Instead apply a second Hadamard. The sum yields amplitude 1 and the difference yields 0. Measurement now returns zero with certainty.
4. Measuring between gates would destroy that interference and yield equal final probabilities across repeated trials.

## Revision

**Common mistake** — Adding probabilities before combining amplitudes loses sign information.

**Recall** — How do amplitudes become probabilities? Take squared magnitudes.
