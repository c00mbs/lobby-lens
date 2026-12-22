# The analyst — honest labeling

**Public label: "Rules-based investigative analyst."**

The public build is deterministic: exact-match retrieval, arithmetic with
denominators, evidence grading, and refusal — over the loaded 2024
snapshot, in the browser. No model is called and no filing is fetched at
answer time. That restraint is a feature for political claims, but it must
not be marketed as open-ended AI reasoning. Copy that says "AI analyst"
without the rules-based qualifier overclaims and is replaced on integration
(see INTEGRATION.md label table).

## The real-AI path (gated, not claimed)
A model layer may be added only behind `validateModelAnswer()`
(`src/analyst.mjs`): the model drafts solely over retrieved records;
citations must be a subset of retrieved source ids; causal language is
rejected; the limits block is mandatory. It ships only after the eval set
covers citation fidelity and refusal on adversarial prompts, with measured
results published beside their limits. Until then: no key, no spend, no
"AI-powered" claim. AI proposes with receipts; a human confirms.
