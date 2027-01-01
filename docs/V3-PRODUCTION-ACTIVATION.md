# cSupply V3 — Production live activation runbook

## Project and boundaries

Use the existing Firebase project `csupply-fb75b`, default RTDB URL `https://csupply-fb75b-default-rtdb.asia-southeast1.firebasedatabase.app`, and **only** `/Versions/Version3_0` for V3 records.

cAdmin role `cAdmin` uses custom claim `csupplyV3CAdmin`. The two intended identities are `rrptvs@gmail.com` and `raajesh@miniappz.in`. Email must be verified in Firebase Authentication; a profile field or legacy `super_admin` claim does not authorize V3.

## Current blocker

The previous GitHub bootstrap deployment failed at `Configure trusted Google Cloud credentials`. The authorized Firebase project credential is not connected. No admin role, claim or RTDB rule has been changed.

Set `V3_FIREBASE_SERVICE_ACCOUNT` as a protected GitHub environment secret in `csupply-v3-firebase`, or change the auth action to an organization-approved Workload Identity Federation connection. Never paste or commit a service-account key. The service account requires narrowly scoped Firebase Auth, RTDB rule-read/write, and Functions deployment permissions.

## Step 1 — Read-only live preflight

Run GitHub Actions → `cSupply V3 - Production Firebase Readiness Audit` with `AUDIT-CSUPPLY-V3`. The job reads the exact live RTDB rules and both Auth user accounts. It reports account existence, enabled and verified flags, current cAdmin claim state and SHA-256 of the rules. It requires the historical root permission from the prior user-supplied rules to match exactly, and refuses to prepare any migration if rules have drifted or another Versions rules tree exists.

The script locally creates `preflight-output/current-rules.private.json` (backup) and `proposed-rules.private.json` (migration candidate), then removes them before the workflow finishes. They are NOT uploaded as public artifacts.

## Step 2 — Legacy compatibility gate

Removing the legacy root-level `.read` changes the ability of legacy clients to fetch the **complete database root**. Even when equivalent top-level branch permissions are retained, a root read cannot be kept allowed while hiding the V3 subtree. Before publishing, verify legacy V1/V2.5 applications do not depend on root-level reads. This cannot be proven by inspecting RTDB rules alone; run actual legacy authenticated user flows against a controlled environment and record evidence.

All individual old-version path and tenant isolation tests must pass. Existing V3 Emulator tests already validate cAdmin and rejection of obsolete `csupplyV3SuperAdmin` claims, but do not cover every legacy UI workflow.

## Step 3 — Controlled RTDB rules migration

Use the complete candidate `firebase/candidate-rules.json` as a reference; never paste it over production blindly. With a verified live-rule snapshot, compute a version-specific merge preserving every existing legacy child rule, removing only the root `.read`, restoring its effective access at established legacy top-level branches, and adding the V3 rules. Save the **exact original** rules in a secure private rollback location before deploying.

Firebase's RTDB rules API writes the **entire** rules JSON. Obtain explicit protected deployment approval; apply only if the live hash still equals the audited baseline; read back and confirm the new hash. On unexpected behavior restore the saved original rules immediately. The repository intentionally does not auto-publish production rules from source pushes.

## Step 4 — Scoped callable deployment and claim assignment

Enable App Check on V3, confirm public `VITE_V3_APPCHECK_SITE_KEY` is set for the site, then run the reviewed `cSupply V3 - Deploy cAdmin Bootstrap` workflow using `DEPLOY-V3-BOOTSTRAP`. It deploys only `ensureV3BootstrapCAdmin` in `asia-southeast1`.

After each of the two designated verified accounts signs in, the callable issues their server-signed claim and reconciles their **V3-only** membership to `cAdmin`. Validate roles and audit entries. The ordinary V3 assignment callable must reject attempts to downgrade either account.

## Step 5 — Final acceptance

- Correct signed-in name, email, role and account status in My Profile.
- cAdmin dashboard reads only V3 profiles, vendors, orders and audit.
- New user may create one pending profile and cannot self-assign a role.
- Tenant A cannot read Tenant B.
- Legacy Super Admin cannot read V3 without separately issued V3 cAdmin claim.
- No financial transaction or invoice issue is enabled without its own verified trusted backend.
- Demo data can be populated/deleted only under its tagged subtree and only by verified cAdmin.

**Current scope is not live activated until production deployment and post-deployment evidence exist.**
