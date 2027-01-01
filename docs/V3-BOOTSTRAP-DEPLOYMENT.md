# cSupply V3 — Verified Super Admin bootstrap and App Check setup

Automatic Super Admin access is restricted to these exact **Firebase Authentication** email identities:

- `rrptvs@gmail.com`
- `raajesh@miniappz.in`

A Firebase-verified, enabled identity is required. A client-side email string or V3 profile field never grants an administrator role.

## Behavior

When either designated user signs into cSupply V3 using Google or email/password, the client calls the trusted `ensureV3BootstrapSuperAdmin` Cloud Function. The function independently loads the authenticated UID with Firebase Admin SDK, validates the account's current email and emailVerified flag, and then:

1. Reconciles the account's V3-only `memberships/{uid}` record to active `superAdmin` (overriding a prior ordinary V3 assignment).
2. Creates an audit record for any membership override.
3. Preserves unrelated custom claims and adds `csupplyV3SuperAdmin: true`.
4. Returns a result so the client can force-refresh its ID token and show **Super Admin**.

The callable is idempotent and cannot be invoked successfully by any other or unverified Firebase account. The ordinary `assignV3UserRole` function rejects attempts to downgrade the two protected accounts.

## Existing Firebase only

Project: `csupply-fb75b`  
RTDB instance: `https://csupply-fb75b-default-rtdb.asia-southeast1.firebasedatabase.app`  
V3 namespace: `/Versions/Version3_0`

**No separate Firebase database or new project is created.** Earlier cSupply user and tenant records are not read or changed.

## App Check — required

The bootstrap function enforces Firebase App Check. Before deploying the updated frontend, register the cSupply V3 web app using reCAPTCHA Enterprise in Firebase App Check and allow `csupply.miniappz.in`.

Set the **public** reCAPTCHA Enterprise site key as the GitHub repository variable `VITE_V3_APPCHECK_SITE_KEY` (Actions → Variables). This key is public by design and is injected during the Vite build; never place an Admin SDK service-account key in this variable.

For local development, a developer may put `VITE_V3_APPCHECK_SITE_KEY=<public site key>` into a local ignored `.env` file.

If the key or backend callable is absent, V3 displays an activation-pending message rather than granting administrator privileges in the browser.

## Secure backend deployment

The repository contains `.github/workflows/v3-bootstrap-deploy.yml` for manual, protected deployment of **only** `ensureV3BootstrapSuperAdmin`. It requires:

- A protected GitHub environment `csupply-v3-firebase`.
- A trusted `V3_FIREBASE_SERVICE_ACCOUNT` environment secret with appropriately scoped Firebase Functions deployment permissions.
- Explicit workflow confirmation `DEPLOY-V3-BOOTSTRAP`.
- Both Firebase Auth accounts verified/enabled.

The other Cloud Functions, RTDB candidate rules, custom user records, and hosting are **not deployed** by that backend workflow. Do not run a blanket Firebase deploy on this shared project.

After deployment, verify both accounts, role override, ID token claim, audit trail, rejection of impersonation, and that old cSupply versions are unaffected. RTDB root-level legacy read rules are a separate security migration and must not be changed without full old-version regression.

## Frontend deployment

The `v3-deploy.yml` build now uses `VITE_V3_APPCHECK_SITE_KEY`; protected frontend deployment fails fast if the GitHub variable is missing. SSH hosting secrets must also be configured.
