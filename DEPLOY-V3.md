# Isolated V3 deployment procedure
1. Back up existing website folder `/v3/` and verify that frozen V1, V2.5 and root website folders are out of scope.
2. Run `npm test` (9 automated tests expected). Run `npm install && npm run build` on your Windows workstation.
3. Upload the **contents** of the generated `dist/` directory to the website's `/v3/` path, not to the domain root.
4. If Vite dependencies are unavailable, upload contents of `deploy-standalone/v3/` to `/v3/` instead. Keep `src/` and `index.html` together.
5. Verify `/v3/` loads; check Console and Network for failed assets; test desktop and mobile widths.
6. Confirm there are no Firebase database network calls. Existing Firebase data must not be modified.
7. If broken, restore the backed-up `/v3/` directory. Do not roll back or modify V1/V2.5.
8. Live authentication, Firebase rules and business transaction integration require separate security sign-off and tests.

For staging and production deploys, use explicitly authorized credentials and obtain a separate deployment approval.


### V3.6 no-build deployment (DEV only)
The directory `deploy-standalone/v3/` is an ES-module static site. Upload its *contents* to the scoped `/v3/` directory, preserving `src/`. It does not use Firebase and requires no node_modules. Make a backup of the existing `/v3/` directory before replacing; restore on regression. Never upload over the domain root. Do not promote to production without approval.
