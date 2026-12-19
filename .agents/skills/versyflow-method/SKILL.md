---
name: versyflow-method
description: >-
  The default working method for VersyFlow. Use for every non-trivial task —
  read persistent memory, explain before changing, plan when scope spans files,
  execute in small verified steps, prove in a real browser, and reflect into
  brain/.
---

# VersyFlow method

This is the default loop. It combines four adapted sources:

| Source | What we keep |
|---|---|
| `poteto/how` | explain the real architecture; critique through four lenses |
| `poteto/verification-skill-example` | feature map + proof bar; drive the real user path |
| `poteto/noodle` | one plan at a time; schedule → execute → verify → reflect |
| `poteto/brainmaxxing` | persistent `brain/` memory; plan, review, reflect, meditate |

The original repositories are MIT (except the verification example, which is a shape-only private reference). See `.agents/skills/ATTRIBUTION.md`.

## Precedence

1. The user's explicit request and the repository's `AGENTS.md`.
2. This method.
3. The specialized skill for the current step.
4. `modern-web-guidance` for HTML/CSS/client-side JS mechanics.

If a skill conflicts with `AGENTS.md`, `AGENTS.md` wins. If a skill references an unavailable tool, adapt the step; never pretend it ran.

## BMad layer

BMad Method v7.2.1 is installed in `.openhands/skills/` and configured in `_bmad/`. Use it for product and delivery thinking:

- `bmad` — chief of staff, setup/status, what to run next;
- `bmad-agent-analyst`, `bmad-agent-pm`, `bmad-agent-architect`, `bmad-agent-ux-designer` — discovery, PRD, architecture, UX;
- `bmad-agent-po` — slicing, ticket tree, replan;
- `bmad-build` — story delivery;
- `bmad-code-review`, `bmad-qa-generate-e2e-tests`, `bmad-retrospective` — validation.

BMad does not replace the repository proof bar. A BMad story is not done until `verify-versyflow` has exercised the user path. For a small bounded fix, skip the BMad ceremony and use `execute` directly; for a feature spanning several screens or decisions, start with the BMad specialist rather than inventing a spec.

Planning artifacts live in `versyflow_bmad_output/`. The active initiative/ticket state is in `_bmad/`; do not hand-edit installer-managed config. Use `npx bmad-method status` to check the installation.

Legacy v6 artifacts are retained; do not migrate or delete them without explicit user approval.

## The loop

### 0. Read

- `AGENTS.md` — non-negotiable project rules.
- `brain/index.md` — prior lessons; open only relevant notes.
- the current plan, if any (`brain/plans/`).
- the actual code, not just file names.

For a UI change, run the `modern-web-guidance` search/retrieve flow before designing the interaction.

### 1. Explain

Use `how` when the subsystem is unfamiliar or the request is an architecture question. Produce the explanation before proposing a change. For a critique, use the four lenses in `how/references/critique-rubric.md`.

### 2. Plan

Use `plan` when the work spans several files, has unclear scope, or carries migration/risk. Write `brain/plans/<slug>/overview.md` and phased files. Stop after planning.

Use `schedule` to turn the plan into a task list. One plan at a time; one task `in_progress`; dependencies before consumers.

### 3. Execute

Use `execute`. Keep the change minimal and within scope. Follow the repository boundaries:

- routes in `app/`, UI in `src/components`, domain logic in `src/domains`, orchestration in `src/services`/`src/hooks`, persistence behind `src/infrastructure/repository/ports.ts`;
- no backend; local-first data only;
- i18n for user-facing text;
- no hardcoded colors, no `user-scalable=no`;
- `createUuid()` for identifiers, `[...array].sort()` instead of `toSorted()`;
- tests for real behavior, not mocks of the code under review.

### 4. Verify

Use `verify-versyflow`. Pick the feature file, build, seed local state, drive the user path with Playwright, check the console, reload for persistence, and capture evidence. Static gates:

```sh
npm run typecheck
npm test -- --reporter=dot
npm run playbook:audit
npm run build
```

Browser gate for UI work:

```sh
AUDIT_BASE_URL=http://127.0.0.1:12000 npm run playbook:browser
```

Never claim a browser check you did not run.

### 5. Reflect

Use `reflect` after a correction, a production bug, or a non-obvious discovery. Write the smallest durable artifact: a test, an `AGENTS.md` invariant, a skill update, or a `brain/` note. Use `meditate` periodically to prune and merge.

## Orchestration

Use `orchestrate` when there are several independent tasks or a backlog. The loop is:

```text
brief → schedule → execute → verify → reflect
```

One plan in flight. A plan-first order stops after planning. A verification stage is separate from implementation. If a stage fails twice, split or debug; do not retry blindly.

## Evidence contract

Every non-trivial completion report states:

```text
Changed: <files / behavior>
Verified: <commands + browser path>
Matrix: <viewports, themes, locale, runtime>
Not verified: <explicit list and reason>
Lesson: <brain note or "none">
```

## When not to use the full loop

For a one-line typo, a pure question, or a read-only inspection, skip the plan and verification ceremony. Still read `AGENTS.md`, still tell the truth about what you ran, and still record a lesson only if it is durable.
