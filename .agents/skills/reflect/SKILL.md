---
name: reflect
description: Capture durable lessons from a finished VersyFlow task or a user correction into brain/, then update the skill or test that should prevent recurrence. Use after a bug fix, a design correction, or a surprising discovery.
---

# Reflect

Run at the end of a task, or immediately after the user corrects a wrong assumption. The goal is to make the next session cheaper and safer, not to write a diary.

## 1. Scan the work

Look for:

- corrections the user made;
- assumptions that proved wrong;
- root causes that were not obvious from the first error;
- verification that was missing;
- project rules that were implicit and should be explicit.

## 2. Classify

- **Project invariant** → add to `AGENTS.md` or a principle.
- **Subsystem knowledge** → add a note under `brain/` and index it.
- **Repeatable process** → update a skill under `.agents/skills/`.
- **Regression risk** → add or strengthen a test.
- **One-off detail** → do not record.

## 3. Write the smallest durable artifact

Prefer a test or a guardrail over prose. If prose is needed, use the format in the `brain` skill: date, area, evidence, rule.

## 4. Close the loop

- Add the note to `brain/index.md`.
- If a skill changed, update its description and examples.
- If a test was added, run it and report the command.
- Remove the temporary note if the lesson is fully encoded elsewhere.

## Output

```text
Lesson: <one line>
Encoded in: <brain note | AGENTS.md | test | skill>
Evidence: <command or reproduction>
```

## Source

Adapted from `poteto/brainmaxxing` reflect loop (MIT).
