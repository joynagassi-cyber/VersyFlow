---
name: brain
description: Read and maintain VersyFlow's persistent memory in brain/. Use at the start of non-trivial work and after a correction or non-obvious discovery; the vault is markdown, one topic per file, indexed with wikilinks.
---

# Brain

`brain/` is the project's persistent memory. It is read at the start of non-trivial work and written after a correction, a production bug, or a durable codebase lesson. It is not a changelog and not a duplicate of `AGENTS.md`.

## Read first

1. `brain/index.md` — the map.
2. `brain/principles.md` — the engineering principles.
3. The note(s) relevant to the task, if any.

If the task touches a subsystem with no note, do not invent one; create it only after you have a real lesson.

## Write

Write when:

- the user corrected a wrong assumption;
- a bug had a non-obvious root cause;
- a project invariant was discovered;
- a verification path was missing and now exists;
- a skill needed a concrete example or guardrail.

Do not write when the information is already in `AGENTS.md`, the code, or a test.

### Format

One topic per file. Use a short title, the date, the evidence, and the rule to apply next time:

```markdown
# Insecure HTTP breaks crypto.randomUUID

**Date:** 2026-12-19
**Area:** memorization / runtime

`crypto.randomUUID()` is unavailable when `isSecureContext` is false.
Use `createUuid()` from `src/lib/uuid.ts`.

**Evidence:** reproduced at `http://10.x.x.x:12000`; `Crypto.prototype.randomUUID` deleted in Playwright.
**Rule:** any browser API added to a route must be tested on an insecure HTTP origin.
```

Then add the note to the relevant index (`brain/index.md`, a topic index, or `brain/principles.md`) with a `[[wikilink]]`.

## Maintain

- Merge duplicates; delete stale notes.
- Prefer one durable rule over five anecdotes.
- If a note contradicts `AGENTS.md` or a test, resolve the contradiction; do not keep both.
- When a lesson becomes structural, encode it in a test, a skill, or a guardrail, then simplify the note.

## Boundaries

- Do not store secrets, tokens, personal data, or credentials.
- Do not copy whole files; link to paths.
- Do not use the brain as a task tracker; use `brain/plans/` for plans and the task tracker for execution.

## Source

Adapted from `poteto/brainmaxxing` (MIT). Hooks from the original are intentionally not installed; OpenHands reads `AGENTS.md` and this skill instead.
