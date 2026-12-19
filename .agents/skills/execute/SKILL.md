---
name: execute
description: Implement one scheduled VersyFlow task with scope discipline, real tests, and a clean commit. Use after schedule; pair with verify-versyflow and reflect.
---

# Execute

Implement the assigned task. Do not expand scope because you noticed something else; record it and finish the task.

## 1. Scope

State:

- the task and its observable outcome;
- the files and boundaries involved;
- what is explicitly out of scope;
- the verification command or feature file that will prove it.

Read the relevant code before editing. Use `how` if the subsystem is unfamiliar.

## 2. Decompose

Split only when a change is independently compilable and reviewable. Keep shared types, ports, and migrations in the first change. Do not create parallel versions of the same file.

## 3. Implement

- Follow existing patterns: `app/` routes, `src/domains`, `src/services`, `src/hooks`, `src/infrastructure/repository/ports.ts`.
- No backend calls; local-first data only.
- No hardcoded colors, no `user-scalable=no`, no direct `crypto.randomUUID()` or `toSorted()`.
- New user-facing text goes through i18n; French and English are gold.
- Add a test when the behavior is testable; do not mock the code under review.
- Use `createUuid()` from `src/lib/uuid.ts` for identifiers.

## 4. Verify

Run the narrowest meaningful checks first:

```sh
npm run typecheck
npx vitest run <targeted test>
```

Then the broader gate when the change is ready:

```sh
npm test -- --reporter=dot
npm run playbook:audit   # screen work
npm run build            # final bundle
```

Use `verify-versyflow` for the browser path. Never claim a check you did not run.

## 5. Commit

Use one logical commit:

```text
<type>(<scope>): <description>
```

Types: `feat`, `fix`, `refactor`, `test`, `docs`, `chore`. Do not commit generated artifacts, secrets, `node_modules`, or temporary scripts.

## 6. Reflect

If the task revealed a non-obvious lesson, write it to `brain/` and update the test or skill that should encode it. Do not create a note for routine work.

## Principles

Read at runtime from `brain/principles/`: `prove-it-works`, `subtract-before-you-add`, `boundary-discipline`, `fix-root-causes`, `outcome-oriented-execution`.

## Source

Adapted from `poteto/noodle` execute methodology (MIT) and `poteto/brainmaxxing` principles (MIT).
