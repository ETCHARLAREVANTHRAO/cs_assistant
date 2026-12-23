## The domain and codomain matter

A function assigns exactly one output in the codomain to each input in the domain. **Injective** means distinct inputs have distinct outputs. **Surjective** means every codomain element is hit. A **bijection** is both, so its inverse maps every codomain element back to one input.

## Worked example

Take f: {1,2,3} → {A,B}, with f(1)=A, f(2)=A, f(3)=B. It is surjective because both A and B are hit. It fails injectivity because 1 and 2 map to A. Swapping the mapping arrows would give two outputs for input A, so the inverse relation would fail to be a function.

If g(A)=0 and g(B)=1, then (g ∘ f)(2)=g(f(2))=g(A)=0. Composition applies the rightmost function first and requires the intermediate value to be a valid input to the next function.

## Revision

- **Recall:** The range is the set of actual outputs. The codomain is the declared set of possible outputs.
- **Common mistake:** Checking surjectivity without naming the codomain.
- **Edge case:** The same output rule can be a bijection for one codomain and fail surjectivity for another.
