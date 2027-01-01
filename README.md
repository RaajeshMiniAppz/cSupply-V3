# cSupply V3

Multi-tenant customer, vendor and Super Admin platform.

## Current release candidate

**V3.15** adds a signed-in My Profile view (name, email, verified role), a Super Admin read-only data adapter for `/Versions/Version3_0`, and server-authorized role/vendor management function code.

**Security / release status:** The Firebase Cloud Functions, claims and full RTDB rule migration have **not** been deployed. Financial writes and role-management UI must not be enabled until the shared database's legacy root-level read rule has been safely refactored and all emulator and legacy regression tests pass.

The complete tested V3.15 source package is supplied separately in the project conversation. Import its files at the repository root, review `firebase/RULES-MIGRATION-REVIEW.md` and `docs/V3.15-LIVE-ADMIN.md`, then run `npm install && npm test && npm run build` before any deployment.

Target Firebase project: `csupply-fb75b`, existing Realtime Database, V3 data root: `/Versions/Version3_0`. No separate Firebase instance. Do not touch legacy V1/V2.5 data.

Intended bootstrap administrators: `rrptvs@gmail.com` and `raajesh@miniappz.in`, with verified Firebase identities and trusted claims only.
