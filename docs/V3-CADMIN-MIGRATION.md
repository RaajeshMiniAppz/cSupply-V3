# cSupply V3 cAdmin role separation — release checklist

## Purpose

V3's highest-privilege role is **cAdmin**, NOT legacy `Super Admin`. This is a V3-specific naming and authorization boundary within the existing Firebase project `csupply-fb75b` and existing Realtime Database instance.

| Property | Legacy cSupply | V3 |
|---|---|---|
| Privileged Firebase claim | `super_admin` | `csupplyV3CAdmin` |
| Role label / membership | `Super Admin` | `cAdmin` |
| Data | pre-existing roots | `/Versions/Version3_0` |
| Bootstrap accounts | existing legacy policy | `rrptvs@gmail.com`, `raajesh@miniappz.in` (verified Auth identities only) |
| Role elevation | legacy code | `ensureV3BootstrapCAdmin` trusted callable |

**No client-side allowlist grants permission.** The cAdmin callable checks the actual signed-in Firebase UID, verified email, enabled status and exact two-email policy, then reconciles V3 membership and issues the signed cAdmin custom claim. Ordinary V3 assignment calls cannot downgrade protected accounts.

## Migration from earlier V3 names

- The old V3-only `csupplyV3SuperAdmin` custom claim is removed for bootstrap identities when the new callable refreshes their claims. It is no longer accepted by V3 UI or candidate V3 rules.
- The legacy project-wide `super_admin` claim is **not** deleted or modified by V3 provisioning.
- The old callable `ensureV3BootstrapSuperAdmin` is **not** exported by the new V3 Functions bundle. Verify whether any previous deployment exists before deleting it; do not remove any legacy function with a similar name.
- Historical V3 role `superAdmin` is reconciled to `cAdmin` only for the two specified verified bootstrap accounts. Other users need a separate approved role-migration plan.

## Deployment credentials — independent blocker

The most recent GitHub bootstrap run failed in `Configure trusted Google Cloud credentials`. Renaming this role does **not** fix that failure. Set the protected GitHub **environment secret** `V3_FIREBASE_SERVICE_ACCOUNT` in environment `csupply-v3-firebase`, with the required deployment authorization, or adapt the reviewed workflow to Workload Identity Federation. Do not commit or paste a private key into the repository or chat.

GitHub Actions workflow: `.github/workflows/v3-bootstrap-deploy.yml`. Once the trusted credentials are configured, run it with confirmation `DEPLOY-V3-BOOTSTRAP`. It deploys **only** `ensureV3BootstrapCAdmin` and does not publish RTDB rules.

Frontend deploy separately requires `VITE_V3_APPCHECK_SITE_KEY` and the already defined V3 SSH secrets. The V3 App Check registration and enforcement must be configured before real bootstrap requests can succeed.

## Critical database rule boundary

This change distinguishes **role identities**, but does **not** fully isolate V3 data while the old RTDB root `.read` grant still exists. The candidate `firebase/candidate-rules.json` changes *only the V3 claim references* to `csupplyV3CAdmin`, leaves legacy `super_admin` rules intact, and removes the legacy root grant as previously designed. Do **not** publish that candidate without comprehensive historical V1/V2.5 client compatibility testing. Firebase's read permissions cascade and child denials cannot override a parent allow.

## Acceptance

1. Full source/build and Playwright UI tests green in GitHub.
2. Firebase Emulator tests green: cAdmin claim accepted only with verified Auth; obsolete V3 claim and legacy `super_admin` denied for V3; legacy paths retain intended access.
3. Confirm both bootstrap Auth accounts exist, verified and enabled.
4. Configure GitHub Firebase deployment secret and App Check.
5. Deploy `ensureV3BootstrapCAdmin` using approved protected workflow.
6. Validate cAdmin claim and membership, My Profile role display, assigned administrative pages, and denied unauthorized users.
7. Before full live V3 admin-data reads: complete root-level RTDB rules migration and legacy regressions.
8. Keep demo data and financial writes disabled until independently authorized and tested.

Current source changes do not, by themselves, grant cAdmin to any production Firebase account.
