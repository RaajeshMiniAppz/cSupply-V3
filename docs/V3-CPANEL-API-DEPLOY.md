# Direct cPanel API deployment (V3 only)

**Goal:** Publish cSupply V3 from protected GitHub without cPanel SSH, using one API token stored in GitHub secrets.

## One-time setup
1. Sign in to cPanel as the account owner.
2. Open **Security → Manage API Tokens** and create a short-lived token, e.g. `csupply-v3-deploy`. Restrict permissions to File Manager if your host offers scoped tokens. Do **not** paste the token into ChatGPT, source files, workflow logs or a public issue.
3. Open https://github.com/RaajeshMiniAppz/cSupply-V3/settings/environments → `csupply-v3` → **Environment secrets**.
4. Set `V3_CPANEL_API_TOKEN` to the token. Existing `VITE_V3_APPCHECK_SITE_KEY` repository variable must remain configured.
5. The workflow uses previously supplied hosting identifiers:
   - `V3_CPANEL_HOST=sprint.herosite.pro`
   - `V3_CPANEL_USER=oududrbp`
   - `V3_CPANEL_TARGET_DIR=/home/oududrbp/csupply.miniappz.in/v3`
   Confirm these in cPanel. If they differ, edit protected workflow and its docroot gate before deployment; never disable the path check.
6. Run GitHub Actions **cSupply V3 - cPanel API Token Release (Backup and Rollback)** with confirmation `DEPLOY-V3-CPANEL-API`, or use protected owner issue command `/deploy-v3-cpanel-api` on issue #2.

## Safety / release behavior
- Workflow requires the cPanel token and App Check site key before any hosting changes. Runs source tests and builds a production Vite site.
- cPanel UAPI checks the existing `/v3/index.html`, creates a compressed backup, uploads a new archive with a versioned staging directory, extracts and verifies its index.
- Renames only the current V3 folder to a timestamped backup, renames the staged V3 folder into place, and smoke-checks the homepage plus all compiled JS/CSS assets.
- A failed promotion or failed live smoke check triggers directory rollback. No old directory or archived backup is hard-deleted.
- Changes never touch the hosting folders for V1/V2.5, Firebase authentication/RTDB rules, customer financial records or other domains.
- cPanel tokens can have broad account access. Use a short expiry, a GitHub protected environment, and revoke them after rollout as appropriate.

## Known limitations
- Some older cPanel builds may not have the `Fileman/extract_file` UAPI function. The workflow then stops before modifying the existing `/v3/` folder. Use SSH or cPanel File Manager if the server lacks this function.
- If the hosting docroot is different from the previously identified path, this workflow deliberately fails rather than guessing.
- **A green GitHub deploy and unauthenticated smoke test do not prove authenticated Customer/Vendor/cAdmin UI functionality.** Test with authorized real identities and synthetic V3-only data after deployment.
- Existing production cPanel SSH secrets remained absent during prior attempts. This API route is a separate supported method; it still requires an authorized cPanel token.
