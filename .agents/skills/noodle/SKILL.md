---
name: noodle
description: Noodle-inspired orchestration for VersyFlow. Use when the user asks for Noodle, a backlog, parallel agent work, or a scheduled loop; delegates the actual loop to orchestrate/schedule/execute.
---

# Noodle (adapted)

The Noodle CLI is optional in this workspace. The adopted part is the loop:

```text
brief → schedule → execute → verify → reflect
```

Use `orchestrate` for the full method, `schedule` to turn a plan into tasks, and `execute` to implement one task. The Noodle binary is not required, and no `.noodle/` runtime state is committed.

## If the CLI is installed

```sh
noodle --version
noodle skills list
noodle start --once
```

Noodle reads `.agents/skills/`. It is not configured with a Claude/Codex provider in this repository, so do not start a loop unless the user explicitly asks and the provider is available.

## Rules carried over

- One plan at a time.
- A stage has one purpose; implementation and verification are separate.
- Two failures on the same stage trigger a split or a debugging order.
- Do not edit `main` in a shared multi-agent setup without explicit approval.

## Source

Adapted from `poteto/noodle` (MIT). See `.agents/skills/ATTRIBUTION.md`.
