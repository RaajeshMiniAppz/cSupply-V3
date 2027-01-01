# cSupply V3.13 — GitHub + Playwright CI

Desktop-first responsive demo application. Firebase V3 onboarding is included in source but depends on deployed secure rules and trusted role provisioning.

Run: `npm install`, `npm test`, `npm run build`, `npm run test:browser`.

See `PLAYWRIGHT-SETUP.md` for CI, screenshots, read-only live checks, and limitations; `GITHUB-SETUP.md` for guarded cPanel SSH deployment.


## V3.15 Profile + live Super Admin data adapter
- My Profile shows signed-in name, email and V3 role.
- Live Super Admin collection reads and two privileged callable integrations are added.
- Admin writes are not enabled without verified claims, App Check, deployed Cloud Functions and audited RTDB rules.
- `firebase/candidate-rules.json` is **not cleared for deployment**.
