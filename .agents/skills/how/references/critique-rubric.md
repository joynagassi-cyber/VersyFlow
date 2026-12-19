# VersyFlow architectural critique rubric

Review the subsystem through the four lenses below. Not every question needs every lens, but a full critique should say whether each lens applies.

## 1. Boundaries and abstraction

- Does each abstraction represent a real domain concept, or is it an indirection layer kept "in case"?
- Are routes, screens, hooks, domain services, repositories, and storage separated where they change independently?
- Is business logic entangled with React rendering, routing, or browser APIs?
- Does the companion/reader/session layer know about persistence details it should not know?
- Is the boundary testable in isolation, or does it require the whole app and a running browser?

Over-abstraction is as risky as under-abstraction. A flat, obvious design is correct when the domain is simple.

## 2. Data and local state

- Do the types describe what is actually stored, including optional legacy fields and migrations?
- Does the data model fit the access pattern, or is code constantly reshaping records?
- Is there one write path for memorization, review logs, profiles, and settings, or several competing ones?
- Are ownership, profile isolation, concurrency, and idempotency explicit?
- Are localStorage, SQLite/Capacitor, mock repositories, and demo data hidden behind the same ports?
- Are failures at the storage boundary surfaced as recoverable UI states, not crashes?

## 3. Evolution and complexity

- If the most plausible next requirement landed tomorrow, how many files would change?
- Are assumptions about translation, route shape, browser support, or account state hardcoded?
- Is complexity concentrated in the hard parts (FSRS, i18n, local persistence) or in accidental boilerplate?
- Are legacy paths still preserved even though no caller depends on them?
- Does the design survive a new screen, a new language, or a new runtime without a rewrite?

Do not penalize hypothetical changes. Focus on changes implied by the product roadmap and the current code trajectory.

## 4. Consistency and proof

- Does this subsystem follow the patterns used elsewhere in VersyFlow, or does it invent a parallel one?
- Are the Playbook rules, i18n rules, and repository ports respected?
- Is the change verified at the user-visible boundary: route, keyboard, persistence, reload, mobile, insecure HTTP?
- Do tests exercise real code paths rather than mocks of the behavior under review?
- Are claims backed by a command, a screenshot, a DOM assertion, or a test result with a date?

Unexplained inconsistency is a maintenance burden. A deliberate divergence is acceptable when the reason is documented.

## Severity

- **Structural** — wrong boundary, broken data model, or coupling that blocks plausible work.
- **Concern** — real friction or risk, but the system still works and the cost is bounded.
- **Observation** — tradeoff, inconsistency, or debt worth noting.

For every finding: name the components, show the dependency or code path, state the concrete impact, and propose the smallest credible fix.
