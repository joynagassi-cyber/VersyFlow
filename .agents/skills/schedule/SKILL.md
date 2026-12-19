---
name: schedule
description: Turn a VersyFlow plan or backlog into an ordered task list with explicit dependencies. Use before starting a multi-step feature, refactor, or verification sweep.
---

# Schedule

Read the source of truth before writing tasks:

- `brain/plans/<plan>/overview.md` and its phase files;
- `AGENTS.md` for non-negotiable rules;
- the current `git status` and test state;
- `docs/design/PLAYBOOK-AUDIT.md` when the work touches screens.

## Choose one plan

Pick the highest-priority plan with unfinished phases. If no plan exists, create one with the `plan` skill when the work spans several files or has unclear scope. For a one-file fix, skip the plan and use a short task list.

## Decompose

Each task must be:

- independently reviewable;
- small enough to verify in one pass;
- tied to one observable outcome;
- explicit about files and tests;
- ordered so shared types/contracts land before their consumers.

Mark dependencies. Do not schedule two tasks that edit the same shared state in parallel unless the concurrency is proven safe.

## Output

Create the task list with the task tracker, with one task `in_progress` at a time. Each task title should start with a verb and name the boundary:

```text
Fix memorization workspace on insecure HTTP
Verify Bible reader mobile + dark
Add regression test for missing crypto.randomUUID
```

For each task, note the verification command or feature file. If a task has no verification path, it is not ready to schedule.

## Stop conditions

- The plan is blocked by a missing decision or credential: record it and stop.
- The next task would touch more than one independent concern: split it.
- A prior task failed twice: schedule a debugging task, not another blind attempt.

## Source

Adapted from `poteto/noodle` scheduling discipline (MIT), with VersyFlow plans and task tracking.
