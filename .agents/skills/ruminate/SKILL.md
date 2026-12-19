---
name: ruminate
description: Mine repeated corrections and workflow patterns from available VersyFlow session history or notes, then propose brain notes and skill updates. Use occasionally to bootstrap or refresh the method; never read private data without permission.
---

# Ruminate

Look for patterns that individual `reflect` passes missed. This is optional and should be run occasionally, not after every task.

## 1. Choose a source

Allowed sources, in order:

1. the current conversation and task list;
2. notes already in `brain/`;
3. repository docs and commit history;
4. a conversation archive explicitly provided or authorized by the user.

Do not scan a home directory, private messages, credentials, or unrelated projects. If the source is not explicitly available, say so and stop.

## 2. Look for

- the same correction given more than once;
- commands the user runs repeatedly;
- verification steps that are always manual;
- project rules that are rediscovered each session;
- skills that are too generic to help.

## 3. Propose

For each pattern, propose one of:

- a brain note;
- an `AGENTS.md` invariant;
- a test or guardrail;
- a skill update;
- nothing, if it is a one-off.

Do not write a huge report. Prefer three high-value changes over thirty observations.

## 4. Apply only with evidence

If the pattern is supported by at least two concrete occurrences, apply the smallest change and record the evidence. Otherwise leave it as a proposal.

## Output

```text
Source: <conversation | brain | docs | authorized archive>
Patterns: <count>
Applied: <list>
Proposed: <list>
Skipped: <list with reason>
```

## Source

Adapted from `poteto/brainmaxxing` ruminate concept (MIT), with a stricter privacy boundary.
