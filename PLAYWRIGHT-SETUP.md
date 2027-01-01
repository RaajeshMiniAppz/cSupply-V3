# cSupply V3 — Playwright + GitHub Actions

## Architecture and scope

- On every PR and push to `main`: Node source tests, Vite build, Playwright local preview tests in Chromium/Firefox/WebKit and Android/iPhone/tablet viewports.
- Manual deployment is gated by environment `csupply-v3` and the `DEPLOY-V3` confirmation.
- After a successful manual deployment: **read-only public smoke test**. It never logs in or submits forms and rejects non-GET/HEAD/OPTIONS requests.
- Local browser tests use only local-demo state. They never create live orders, user accounts, invoices, or payments.
- No browser-testing SaaS or TinyFish account is needed. GitHub-hosted runner minutes may be charged according to the GitHub account plan.

## Installation

```bash
npm install
npx playwright install chromium firefox webkit
npm test
npm run build
npm run test:browser
```

To run the live read-only smoke suite manually:

```bash
npx playwright install chromium
npm run test:smoke
```

Playwright's local suite starts Vite preview itself. Screenshots/traces on failure go into `test-results/`; `playwright-report/` contains the HTML report. Browser tests include separate desktop, tablet, Android and iPhone projects.

## Security boundary

**Do not commit Firebase Admin keys, passwords, OAuth tokens, or real user data.** GitHub CI has no Firebase credentials. Live auth/tenant-isolation testing requires a separately authorized secure environment or Firebase Emulator Suite with synthetic accounts and explicit RTDB rules. A visible Google sign-in button is NOT proof OAuth works.

When permission tests are implemented, create distinct synthetic identities for Super Admin, Vendor Admin, Vendor Staff, Customer and unauthorized outsiders. Assert failed reads from other tenants and absence of self-assignable roles. RTDB rules are shared with older cSupply versions in the same Firebase project; never deploy blanket rules from this package.

## Known limitations

- npm packages could not be fetched in the current artifact-building sandbox; GitHub CI must install them and run browser tests before this workflow can be declared fully green.
- Mobile responsiveness is verified through Playwright device emulation, not physical-device hardware testing.
- Because local CI uses Firebase JS initialization against a real Firebase project, the test suite never submits login and blocks RTDB writes; a future emulator-only auth suite is recommended.
- This workflow does not activate Firebase functions, RTDB writes, role claims or transactional operations.
- Confirm your GitHub repository contains the entire application, package-lock.json when generated, the new workflow, and the `tests` directory.
