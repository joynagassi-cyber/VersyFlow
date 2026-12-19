---
name: meditate
description: Audit and prune VersyFlow's brain and skills. Use periodically or after several reflections to merge duplicates, resolve contradictions, and improve skills from accumulated lessons.
---

# Meditate

Audit the memory system, not the product. Run this after several `reflect` notes or when a skill feels stale.

## 1. Inventory

- list `brain/` notes and their indexes;
- list `.agents/skills/*/SKILL.md`;
- read `AGENTS.md` and the Playbook rules.

## 2. Find

- duplicate or contradictory notes;
- principles stated in prose but not enforced by a test or skill;
- skills that reference removed paths, old commands, or obsolete models;
- lessons that recur but have no guardrail;
- notes that are really task logs and should be deleted.

## 3. Improve

For each issue, choose the smallest durable change:

- merge notes into one topic;
- move a project invariant to `AGENTS.md`;
- add a regression test;
- update a skill's steps or description;
- delete stale content.

Do not rewrite the whole vault. Do not add new abstractions without evidence.

## 4. Verify

- all wikilinks resolve;
- skill frontmatter is valid;
- commands in skills exist in `package.json`;
- the referenced paths exist.

## Output

```text
Brain notes: <before> → <after>
Skills updated: <list>
Contradictions resolved: <list>
Guardrails added: <tests / AGENTS rules>
Stale removed: <list>
```

## Source

Adapted from `poteto/brainmaxxing` meditate skill (MIT).
