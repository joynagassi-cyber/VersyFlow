# VersyFlow — project memory

**Type:** French Bible verse memorization app
**Stack:** React 18 + Vite + TypeScript, local-first, Capacitor targets
**Data:** no backend; localStorage/SQLite behind repository ports; `VITE_DATA_MODE=mock` by default
**Design:** editorial monochrome + raspberry accent; Playbook 2026 rules in `AGENTS.md`

## Boundaries

- Routes: `app/` and `src/main.tsx`.
- UI: `src/components/`, `src/shells/`.
- Domain: `src/domains/`.
- Orchestration: `src/services/`, `src/hooks/`.
- Persistence: `src/infrastructure/repository/ports.ts` and mode repositories.
- Bible text: `public/data/bible/` via `src/services/bible-text-service.ts`.
- Design evidence: `docs/design/`.

## Non-negotiables

- No backend calls; no secret required to run.
- One `h1` per screen; five states (empty, loading, error, success, limit).
- No hardcoded colors; tokens only.
- i18n for all user-facing text; French and English are gold.
- Browser compatibility: use `createUuid()` and `[...].sort()`; never direct `crypto.randomUUID()` or `toSorted()`.
- Verify on HTTPS/localhost **and** insecure HTTP LAN when browser APIs are involved.

## Verification

- Static: `npm run typecheck`, `npm test -- --reporter=dot`, `npm run playbook:audit`.
- Build: `npm run build`.
- Browser: `npm run preview -- --host 0.0.0.0 --port 12000`, then Playwright or `npm run playbook:browser`.
- Feature map: `.agents/skills/verify-versyflow/references/features/`.

## Open risks

- Local data migrations and profile isolation are easy to break; always reload after a write.
- Lazy chunks can fail after a rebuild; hard reload before diagnosing.
- Only LSG is shipped in `public/data/bible/`; comparison needs a second translation.
