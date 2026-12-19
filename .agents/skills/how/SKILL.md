---
name: how
description: Explain how a VersyFlow subsystem, route, or data flow works, then optionally critique its architecture. Use for onboarding, architecture questions, and design reviews; adapts the original multi-agent `/how` method to this single-agent workspace.
---

# How — explain, then critique

Answer "how does X work?" with a senior-engineer-level explanation of the real code, not a file inventory. Two modes:

1. **Explain** (default): trace the code and produce a clear mental model.
2. **Critique**: explain first, then review the architecture through four lenses.

The original skill fans out explorer and critic subagents. In this workspace, use the same method sequentially unless subagents are actually available. Never pretend a subagent ran.

## Explain mode

### 1. Frame the question

Identify whether the question is about a subsystem, a feature flow, a runtime trace, or an architectural overview. State your interpretation before exploring if it is ambiguous. Do not ask and wait when you can make a reasonable first pass.

Decide whether the question is:

- **Simple** — one module, one function, one narrow flow. Explore and explain in one pass.
- **Complex** — several layers, routes, stores, repositories, or a full journey. Explore in 2–4 angles, then synthesize.

When in doubt, start simple and widen only when a call chain crosses a boundary.

### 2. Explore the actual code

For complex questions, take 2–4 distinct angles, one at a time:

- entry point and route/navigation;
- state, stores, hooks, and domain services;
- persistence, repositories, and data shape;
- rendering, accessibility, and browser/runtime constraints.

For each angle:

1. Find the entry point (route, button, hook, event, test).
2. Follow the call chain: caller → hook/service → domain → repository/storage → render.
3. Read the real implementations; do not infer behavior from file names.
4. Note inputs, outputs, invariants, failure paths, and anything surprising.
5. Stop only when the path from trigger to observable result is complete.

Use `rg`, `git log`, tests, route tables, and `docs/design/PLAYBOOK-AUDIT.md` as evidence. Read `references/explorer-prompt.md` for the exploration checklist.

### 3. Synthesize

Write one explanation. Reconcile overlapping findings and verify contradictions against the code. Read `references/explainer-prompt.md` for the output style.

Required shape, adapted to the question:

- **Overview** — what it is, what it does, why it exists.
- **Key concepts** — only the types, hooks, services, and repositories needed to follow the rest.
- **How it works** — the trigger, the step-by-step flow, data transformations, decision points, failure paths. Use prose, not pseudocode.
- **Where things live** — the files and directories someone needs to start working.
- **Gotchas** — non-obvious behavior, historical context, local-first constraints, browser compatibility.
- **Open questions** — only real gaps; do not invent certainty.

Reference exact paths and symbols. Use a mermaid diagram only when it clarifies a multi-stage flow.

## Critique mode

### 1. Explain first

Run the full explain flow. The critique must be grounded in the actual architecture, not a first impression.

### 2. Review through four lenses

Read `references/critique-rubric.md`. Cover these four angles explicitly:

1. **Boundaries and abstraction** — are the right things separated, and do the abstractions earn their place?
2. **Data and state** — does the local-first data model match access patterns, ownership, and persistence?
3. **Evolution and complexity** — what is the cost of the most plausible next change, and where is accidental complexity?
4. **Consistency and proof** — does it follow existing patterns, and can it be verified at the user-visible boundary?

If the architecture is sound, say so. An empty critique is valid.

### 3. Lead judgment

Classify every finding as **Act on**, **Consider**, **Noted**, or **Dismissed**. For each finding include:

- severity (`structural`, `concern`, `observation`);
- components involved;
- evidence with file references;
- concrete impact;
- the smallest credible fix.

Do not turn this into line-level code review. Do not recommend a rewrite without evidence of a structural cost.

## Output contract

Present the explanation first so it stands alone. Put the critique verdict below it, never instead of it. If you used subagents or parallel passes, say which angles they covered; otherwise say the passes were sequential.

## References

- `references/explorer-prompt.md` — exploration checklist and output schema.
- `references/explainer-prompt.md` — explanation structure and communication style.
- `references/critic-prompt.md` — critic instructions.
- `references/critique-rubric.md` — the four VersyFlow review lenses.
