# Skill sources and attribution

These skills are adapted for VersyFlow. They are not vendored copies of the upstream repositories; prompts, commands, paths, and examples were rewritten for this local-first React app.

| Local skill | Source | Commit | License | Adaptation |
|---|---|---|---|---|
| `how` | [poteto/how](https://github.com/poteto/how) | `b1ef42969ea7a2bb50aa26c2480274828a0385e7` | MIT | Four VersyFlow critique lenses; sequential fallback when subagents are unavailable; no Cursor plugin metadata. |
| `verify-versyflow` | [poteto/verification-skill-example](https://github.com/poteto/verification-skill-example) | `d5abe70d0d8c671672b6cef4069363f26c488feb` | No license (private reference) | Shape only: feature map + proof bar. All Atlas/Harbor content replaced with a VersyFlow feature map; driver is Playwright. No upstream text or feature file copied. |
| `orchestrate`, `schedule`, `execute`, `noodle` | [poteto/noodle](https://github.com/poteto/noodle) | `82d2921c52370f23f29086de81ccfb600939c037` | MIT | Loop and stage discipline retained; Noodle binary/runtime is optional; worktree and provider-specific rules replaced by workspace rules. |
| `brain`, `reflect`, `plan`, `review`, `meditate`, `ruminate`; `brain/` | [poteto/brainmaxxing](https://github.com/poteto/brainmaxxing) | `ec4d8e43dee639d6f5d94aed3ca16af7b298ecfc` | MIT | Vault and principles retained; `.claude` hooks intentionally not installed; `AGENTS.md` is the injection point; review/plan adapted to VersyFlow. |
| `modern-web-guidance` | GoogleChrome/modern-web-guidance | see `skills-lock.json` | see upstream | Unchanged existing skill. |
| BMad Method v7.2.1 (`.openhands/skills/bmad*`) | [bmad-code-org/BMAD-METHOD](https://github.com/bmad-code-org/BMAD-METHOD) | `466d3822ba28eeff215d08a52500b2aa4df06cf3` | MIT | `core-tools` + `method`, configured in `_bmad/`; legacy v6 artifacts retained; no automatic v6 cleanup. |

## MIT license notices

The MIT-licensed upstream repositories require this notice to be retained in copies or substantial portions:

```text
MIT License

Copyright (c) poteto

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

Full upstream license files are retained at:

- `.agents/skills/how/LICENSE`
- `.agents/skills/brain/LICENSE`
- `.agents/skills/orchestrate/LICENSE`

BMad Method is MIT-licensed:

```text
MIT License

Copyright (c) 2025 BMad Code, LLC

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

BMad™, BMad Method™, and BMad Core™ are trademarks of BMad Code, LLC. This repository does not claim ownership of those marks.

## Update policy

The poteto-derived skills are adapted, not automatically synced. To update one:

1. read the upstream diff since the commit above;
2. port only the behavior that fits VersyFlow;
3. update this table and the skill;
4. run `npm test` and a browser verification for any process change that affects the app.

BMad is different: it is installed from `bmad-code-org/BMAD-METHOD` through `npx skills` and refreshed with `npx skills update -p -y` followed by `bmad setup`. Do not hand-edit `.openhands/skills/bmad*`; use `bmad customize` for overrides under `_bmad/custom/`.

Do not add `.claude/hooks`, `.cursor` plugin metadata, or provider-specific model names from upstream without an explicit project decision.
