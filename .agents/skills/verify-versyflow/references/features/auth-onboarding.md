# Auth and onboarding

## Sub-features

- Welcome, local signup, login, demo account, sign-out.
- Five-step onboarding: language, translation, profile name, session goal, reminders.
- Completion gate and redirect to the workspace.
- French/English switch and 45-language selection.

## How to get to it (user POV)

- `/onboarding/welcome` → `Préparer mon espace` → `/auth/signup`.
- `/auth/login`, `/auth/signup`, `/auth`.
- After signup: `/onboarding/language-select`, `/onboarding/translation-select`, `/onboarding/journey/profile`, `/onboarding/session-config`, `/onboarding/reminder-config`, `/onboarding/journey/success`.
- `Ouvrir mon espace` → `/tabs/home`.

## Driving it with Playwright

```js
await page.goto(`${base}/auth/signup`);
await page.getByLabel(/Adresse e-mail/i).fill('verify@versyflow.test');
await page.getByLabel(/Mot de passe/i).fill('TestPass123!');
await page.getByRole('button', { name: /Créer un compte/i }).click();
await page.getByRole('button', { name: /^Continuer$/ }).click();
```

For a returning user, seed auth storage instead of repeating signup. Assert the final route and a workspace heading.

## Gotchas

- Local demo credentials are fictional; never use a real password.
- The profile name step can keep `Continuer` disabled until the name is valid; fill it explicitly.
- Onboarding writes settings and profile data under the mock scope; a clean context is required for a true first-run test.
- A missing `onboardingCompleted` flag redirects back to onboarding even with a valid auth seed.
