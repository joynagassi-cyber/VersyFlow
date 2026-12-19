---
name: plan
description: Break a medium-to-large VersyFlow task into a phased plan under brain/plans/, grounded in the project principles. Use when scope is unclear or the work spans several files; planning only, no implementation.
---

# Plan

Planning only. Do not implement while using this skill.

## 1. Understand the request

Read `AGENTS.md`, `brain/index.md`, and the relevant code. State the user-visible outcome, constraints, and explicit non-goals.

Use `how` if the subsystem is unfamiliar. Use `modern-web-guidance` before planning UI mechanics.

## 2. Choose a plan shape

Create `brain/plans/<slug>/` with:

- `overview.md` — problem, outcome, constraints, non-goals, risks, verification strategy.
- `phase-01-....md`, `phase-02-....md` — one phase per file.

A phase must be independently verifiable and small enough to implement in one session.

## 3. Ground the plan

For each phase, include:

- files and boundaries;
- data/state changes and migration notes;
- tests to add or update;
- browser verification path;
- rollback or safety note for destructive work;
- dependencies on earlier phases.

## 4. Review the plan

Run the `review` skill on the plan. Check principle compliance, scope discipline, and whether the phases actually produce a shippable result.

## 5. Stop

Write the plan and stop. The `schedule` skill turns it into tasks; the `execute` skill implements it.

## Output

```text
Plan: brain/plans/<slug>/overview.md
Phases: <count>
Verification: <commands / feature files>
Open decisions: <list or "none">
```

## Source

Adapted from `poteto/brainmaxxing` plan skill (MIT).
