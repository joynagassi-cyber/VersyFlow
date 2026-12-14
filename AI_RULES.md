# VersyFlow — AI Rules

## Tech Stack

- **React 18** with **TypeScript** (strict mode) and **Vite** as the build tool
- **Ionic React** (`@ionic/react`) for the app root (`IonApp`) and a few mobile-feel primitives (headers, sheets, pages). Routing is **React Router v6** (`react-router-dom`): routes and shells are declared in `src/main.tsx`, not inside `IonRouterOutlet`
- **Zustand** (`zustand`) for global client-side state — one store per capability (`src/store/`, `src/capabilities/*/store.ts`)
- **Local-only data layer** — every capability is served by in-app adapters (`src/dev/mock/repositories.ts`) behind the ports of `src/infrastructure/repository/ports.ts`; no backend, no network calls
- **Capacitor** (`@capacitor/core`, `@capacitor/android`, `@capacitor/ios`, plus `sqlite`, `local-notifications`, `network`, `haptics`…) for native mobile bridges
- **i18next + react-i18next** for internationalization — **45 locales** live in `src/i18n/locales/*.ts`; the supported list is `SUPPORTED_LANGUAGES` in `src/domains/i18n/config.ts`
- **ts-fsrs** 5 for spaced-repetition scheduling — this is the only engine the app instantiates (see “Spaced Repetition”)
- **Zod** for runtime input validation and schema definitions
- **Tailwind CSS** 3.4 for styling — primary utility-first approach across all new components
- **Solar Icons** (`@solar-icons/react`) is the single icon library, wrapped by `<DuoIcon />`
- **Shadcn-style primitives** live in `src/components/ui/` (built on Radix UI, Vaul, Motion) — prefer these over custom-built equivalents whenever they exist

## Layer Architecture

The app follows Clean Architecture with dependencies that point inward:

```
UI (app/ + src/components/ + src/shells/)
    ↓ imports from
Hooks (src/hooks/) + Stores (src/store/) + Capabilities (src/capabilities/)
    ↓ imports from
Services (src/services/)
    ↓ imports from
Domains (src/domains/) — pure model, rules, ports
    ↑ implemented by
Infrastructure (src/infrastructure/) — storage, Bible loaders, WASM bundle
```

**Hard rules:**

- `domains/` never imports React, screens, stores or `infrastructure/`. A domain may expose its own `service.ts` that orchestrates its own repository port
- Repository ports are contracts only (`src/infrastructure/repository/ports.ts`, `src/domains/*/repository.ts`). The single composition root is `src/infrastructure/repository/mode-repositories.ts`
- Screens go through hooks and stores for state. Importing a domain **type** is allowed and common (19 components do it); importing a data adapter or storage is not
- `infrastructure/` never imports `components/` or `app/`

## File Organization

| Type                         | Location                                            |
| ---------------------------- | --------------------------------------------------- |
| Page / screen (route)        | `app/[feature]/[name].tsx`                          |
| Shell / layout               | `src/shells/[Name].tsx`                             |
| Shared component             | `src/components/[category]/[Name].tsx`              |
| React hook (UI glue)         | `src/hooks/use[Name].ts`                            |
| Store (Zustand)              | `src/store/[name]-store.ts`                         |
| Capability (complex feature) | `src/capabilities/[name]/store.ts`                  |
| Domain entity                | `src/domains/[domain]/entities.ts`                  |
| Domain interface (port)      | `src/domains/[domain]/repository.ts` or `engine.ts` |
| Infrastructure adapter       | `src/infrastructure/[type]/[name].ts`               |
| Service (orchestration)      | `src/services/[name]-service.ts`                    |
| Utility function             | `src/utils/[name].ts`                               |
| Locale file                  | `src/i18n/locales/[code].ts`                        |
| Static data                  | `data/[type]/[name].json`                           |

## Library Selection Rules

### Styling

- **Use Tailwind CSS** for all layout, spacing, colors, and responsive design
- **Use the primitives in `@/components/ui/*`** for complex interactive pieces (dialog, select, slider, toast, sheet) — do not rebuild what already exists
- **Use Ionic components** only where the shells already do (app root, page structure)
- All styles go through the design tokens (`--color-*`, `--gc`, `--tx`) exposed by the theme presets; no literal colors
- Do not use inline `style={{ }}` except for dynamic values that cannot be expressed with Tailwind

### Icons

- **Use Solar Icons** (`@solar-icons/react`) through `<DuoIcon />` — never add a new icon library. `lucide-react` is not a dependency

### Navigation

- **React Router** for route definitions and programmatic navigation (`useNavigate`)
- Every route page is lazy-loaded in `src/main.tsx`; keep the shell eager so navigation never disappears

### State Management

- **Zustand** for all global state — one store per logical domain (`settings-store`, `appearance-store`, …)
- Do not use React `useState`/`useReducer` for cross-component state
- Keep stores thin — they hold state and actions only, no business logic

### Internationalization

- **i18next + react-i18next** for all user-facing strings
- Translate keys live in `src/i18n/locales/[code].ts` — 45 catalogues, all typed by the French one
- Never hardcode strings in components — always use the translation hook
- RTL is driven by `isRTL()` in `src/domains/i18n/config.ts`; `DirSync` applies `dir` on the document
- A new language is not one file: the catalogue, `SUPPORTED_LANGUAGES`, the design/i18n audits and the generated font/calendar data must all agree

### Validation

- **Zod** for all form schemas and runtime data validation
- Define schemas in the same file as the form or service that uses them
- Never validate with manual `if` chains — use Zod `.parse()` or `.safeParse()`

### Data Layer

- The app is frontend-only: no backend client, no cloud calls
- Persistence goes through the ports in `src/infrastructure/repository/ports.ts`
- Screens never touch storage directly — they call a repository, a service or a hook

### Spaced Repetition

- `IFsrsEngine` (`src/domains/fsrs/engine.ts`) is the port; **`TsFsrsEngine` is the engine the app runs**, created once by `src/services/fsrs-factory.ts`
- `WasmFsrsEngine` and `Sm2FallbackEngine` exist as implementations, with tests, but the factory never selects them — no WASM fallback chain is active
- The compiled Rust artifact is committed under `src/infrastructure/wasm/` (built from `rust/fsrs-wasm/`). `isWasmAvailable()` only reports that the file is in the repo; it does not prove the engine works
- Never call the FSRS library directly from components — go through the domain service

### Storage

- The storage port is `IStorage` (`src/infrastructure/storage/storage-types.ts`)
- **`MmkvStorage` is the adapter the stores use, and it is backed by `localStorage`** — there is no MMKV native module in the project despite the name
- `LocalStorageAdapter`, `CapacitorStorage` and `AsyncStorageAdapter` also implement the port
- Demo mode redirects every key under `versyflow:mock-scope:v1:` (`src/dev/mock/storage-scope.ts`)

### Testing

- **Vitest** for unit and integration tests
- **React Testing Library** for component tests
- Test files go next to source (`src/domains/fsrs/__tests__/`) or under `tests/`
- Gates: `npm run typecheck`, `npm run lint`, `npm test`, `npm run verify`

## Conventions

- **PascalCase** for components and entities: `VerseCard`, `MemorizationRecord`
- **camelCase + `use` prefix** for hooks: `useMemorizationSession`
- **camelCase + `Service` suffix** for services: `BibleTextService`
- **Interface prefix `I`**: `IFsrsEngine`, `IMemorizationRepository`
- **UPPER_SNAKE_CASE** for constants: `DEFAULT_LANGUAGE`, `DEFAULT_FSRS_STATE`
- **Barrel exports** (`index.ts`) from every domain and capability folder
- **Lazy load** all route pages in `src/main.tsx` with `React.lazy()`
