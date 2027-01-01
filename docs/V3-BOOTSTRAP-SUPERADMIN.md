# cSupply V3 — Automatic Super Admin assignment

Two designated Firebase Auth accounts are protected:
- rrptvs@gmail.com
- raajesh@miniappz.in

After sign-in, the V3 client calls `ensureV3BootstrapSuperAdmin`. The callable independently retrieves the signed-in UID via Firebase Admin SDK, checks the account is enabled, has a verified email, and that the **Auth account email** matches the exact protected allowlist. An editable database profile's email/name is never trusted.

For eligible accounts, the callable reconciles `/Versions/Version3_0/memberships/{uid}` to `{active:true,role:'superAdmin',tenantId:null,...}`, records an audit event, preserves unrelated existing custom claims, and issues the signed `csupplyV3SuperAdmin:true` claim. The client refreshes its token and presents the verified role. Repeated sign-ins are idempotent. Ordinary tenant role assignment refuses to downgrade either protected account.

The shared Firebase **project and default RTDB instance stay unchanged**. V3 writes occur only under `/Versions/Version3_0`, never in legacy V1/V2.5 branches.

## Trusted deployment procedure
1. Confirm both accounts exist, are enabled and have verified emails in Firebase Authentication.
2. Enable and configure Firebase App Check for V3's site and Cloud Functions. Functions enforce App Check.
3. Install dependencies inside `functions/`, then in a trusted operator environment run:
   `npx firebase-tools deploy --config firebase.v3-functions.json --only functions:ensureV3BootstrapSuperAdmin --project csupply-fb75b`
4. Verify Firebase Functions v2 callable in `asia-southeast1`. Sign in as each designated account and refresh the ID token.
5. Verify that role override, claim, and audit event appear only in V3; try the same call with an unverified/other account and confirm denial.
6. Test downstream V3 rules. **The legacy root-level database read rule is still a separate migration gate**, and no broad RTDB ruleset should be deployed blindly.

Note: The GitHub source push does not activate the Cloud Function. If the callable is not deployed, the app shows Super Admin activation pending rather than assigning privilege client-side.

Do not place Firebase service-account private keys into source or GitHub commits. Do not run a blanket `firebase deploy` against this shared project.
