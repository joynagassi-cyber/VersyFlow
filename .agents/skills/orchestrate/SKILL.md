---
name: orchestrate
description: Orchestrate multi-step VersyFlow work with a Noodle-inspired loop (schedule → execute → verify → reflect). Use for a backlog, a large feature, or several independent tasks; keeps one plan in flight and records evidence.
---

# Orchestrate

This is the adapted Noodle method for this workspace. Noodle's binary is optional; the useful part is the loop and the discipline, not the runtime.

## The loop

1. **Brief** — read `AGENTS.md`, `brain/index.md`, the relevant plan, and the current working tree.
2. **Schedule** — choose one plan and turn its remaining phases into a visible task list.
3. **Execute** — implement one bounded change at a time, with verification after each.
4. **Verify** — use `verify-versyflow` at the user-visible boundary.
5. **Reflect** — write durable lessons to `brain/` and update the skill or test that would have caught the issue.

## One plan at a time

Pick the highest-priority plan with remaining work and finish it end to end. Do not advance five plans by one phase each. If the current plan is blocked, record the blocker and stop; do not context-switch silently.

Exception: a small shared-infrastructure change that unblocks several plans may run alongside the current plan if it is genuinely independent.

## Orders and stages

Represent work as orders, not a flat wish list. Each order has stages:

```text
execute → verify → reflect
```

A plan-first order is:

```text
plan → architecture review → (stop; no implementation)
```

Rules:

- A stage has one purpose and one observable output.
- Do not put implementation and verification in the same stage.
- A verification stage runs `verify-versyflow`, not "I looked at it".
- A reflect stage writes to `brain/` only when there is a durable lesson; do not create noise.
- If a stage fails twice, split it, narrow it, or write a debugging order. Do not retry blindly.

## Scheduling heuristics

- Prefer the smallest change that proves the outcome.
- Front-load shared contracts (types, ports, route shapes) before parallel work.
- Keep dependent phases sequential.
- Put destructive or migration work in its own order with a backup/rollback note.
- If nothing is actionable, say so explicitly; an empty queue is a valid result.

## Worktrees

Use a git worktree only when the environment supports it and concurrent sessions are actually editing the repo. Otherwise work in the current workspace. Never edit on `main` in a shared multi-agent setup without the user's explicit approval.

## Recording

Use the task tracker for the active plan. At the end, report:

```text
Plan: <path>
Orders: <completed / blocked>
Verification: <commands + evidence>
Lessons: <brain note or "none">
```

## Sources

Adapted from `poteto/noodle` (MIT): scheduler loop, one-plan-at-a-time rule, stage composition, and failure timeboxing. See `.agents/skills/ATTRIBUTION.md`.
