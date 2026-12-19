---
name: review
description: Review a VersyFlow code change or plan against the brain principles, with numbered findings, severity, tradeoffs, and scope discipline. Use before committing, before a PR, or when validating a plan.
---

# Review

Review the change or plan, not the author. Ground every finding in a principle, a project rule, or an observed failure. Do not rewrite the change unless asked.

## 1. Read the context

- the diff or plan;
- `AGENTS.md`, especially the Playbook and compatibility rules;
- the relevant `brain/principles/` notes;
- the verification evidence, if any.

## 2. Review axes

1. **Correctness** — does it do what it claims on the real user path? Are edge cases, empty states, and failures handled?
2. **Boundaries** — are routes, hooks, domains, repositories, and storage separated? Is there one write path?
3. **Scope and simplicity** — is every change necessary? Is there a smaller version that proves the outcome?
4. **Proof** — are the tests real, targeted, and passing? Is the browser path verified? Are claims dated and sourced?

For UI work, also check: one `h1`, accessible names, focus, 24/44/48 px targets, contrast, no hardcoded colors, no `user-scalable=no`, reduced motion, 200% zoom.

For data work, also check: profile ownership, idempotency, concurrency, reload persistence, legacy data, migration/rollback.

## 3. Classify

- **Blocking** — correctness, data loss, security, broken user path.
- **Should fix** — real maintainability or UX cost; bounded fix.
- **Consider** — tradeoff or follow-up; not required for this change.
- **Noted** — observation only.

## 4. Output

```text
## Verdict
<ship | ship after fixes | rework>

## Findings
1. [Blocking|Should fix|Consider|Noted] <title>
   Evidence: <file:line / command / screenshot>
   Impact: <what it costs>
   Smallest fix: <one concrete action>

## Scope check
<in scope / out of scope / unverified>

## Principle check
<which principles were tested and how>
```

If there are no findings, say so and state what you verified. An empty review is valid.

## Source

Adapted from `poteto/brainmaxxing` review skill (MIT) and `poteto/how` critique rubric (MIT).
