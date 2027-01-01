# Activate V3 automatic Super Admin bootstrap

This deployment is **separate from the cSupply V3 frontend**, and does not modify RTDB rules or historical data.

The server-side function `ensureV3BootstrapSuperAdmin` recognizes exactly the Firebase Auth accounts:
- `rrptvs@gmail.com`
- `raajesh@miniappz.in`

When either account signs into V3, it verifies the exact Firebase Auth UID, email address, emailVerified=true, and enabled state. It overrides the **V3-only** membership and writes the signed custom claim `csupplyV3SuperAdmin:true`. Other roles and legacy data are unaffected.

## One-time deployment setup
- Create a protected GitHub environment named `csupply-v3-firebase` with a required reviewer.
- Store `V3_FIREBASE_SERVICE_ACCOUNT` as a GitHub environment secret containing a trusted Google service-account JSON with *scoped* permission to deploy Cloud Functions and administer Firebase Authentication and V3-only RTDB access. Never commit the key.
- Prefer Workload Identity Federation over long-lived JSON credentials when your organization can configure it.
- Ensure Firebase App Check is configured for the cSupply V3 web origin and callable functions. The server enforces App Check.
- Confirm both Firebase Authentication accounts are present, enabled and email-verified.
- Open GitHub Actions → **cSupply V3 - Deploy Super Admin Bootstrap** → Run workflow, enter `DEPLOY-V3-BOOTSTRAP`, approve the protected environment.

The workflow deploys **only** the new callable in the existing `csupply-fb75b` project. It does not deploy the unreviewed RTDB candidate rules, any other functions, or a frontend release.

## Validation
Sign in using each protected email through the V3 profile menu (Google or email/password). After bootstrap:
- signed Firebase ID token has `csupplyV3SuperAdmin:true`;
- `/Versions/Version3_0/memberships/{uid}` has `active:true`, `role:superAdmin`;
- My Profile displays **Super Admin** and the Super Admin workspace appears;
- protected account cannot be downgraded using the ordinary `assignV3UserRole` callable;
- a different or unverified account remains unauthorized.

**Shared RTDB rules are a separate security gate.** Existing legacy root-level read rules must be reviewed and migrated without breaking older cSupply clients before the V3 administrative data views are considered fully live.
