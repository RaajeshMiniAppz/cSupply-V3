# cSupply V3 Firebase integration contract (NOT LIVE)

Firebase project: `csupply-fb75b`.

**Exclusive permitted V3 data root:** `/Versions/Version3_0` in `https://csupply-fb75b-default-rtdb.asia-southeast1.firebasedatabase.app`.

The user-supplied Firebase web config is recorded in `src/firebase.js` but is not a secret and does not confer data access. The current runnable app uses localStorage solely for demonstration cart and demo orders. It makes **zero Firebase requests**. No authorization or Firebase rules have been tested.

Before enabling remote access:
1. Inspect existing cSupply Firebase Auth tenancy mapping, rules, deployed functions and the complete database shape. Never assume `/Versions/Version3_0` can be written just because the URL exists.
2. Implement explicit tenant identity and server-side authorization. Do not make a role dropdown a security boundary. The prototype's role switcher is visual demonstration only.
3. Enforce rules that deny unauthenticated access, scope every operation to `/Versions/Version3_0`, and isolate tenants below the root (e.g., `/Versions/Version3_0/tenants/{tenantId}/...`). Test with separate authorized accounts.
4. Prefer authorized Cloud Functions for pricing, order acceptance, PI approvals, invoice issue/freeze, billing, payment allocation, and rental inheritance. Do not grant browser clients authority to create issued financial documents.
5. Use validated business service contracts, idempotency keys, immutable event trails, and decimal-safe currency calculations.
6. Use a dedicated V3 dev/test deployment target and verify it cannot touch frozen V1/V2.5 or production records. Obtain explicit release authorization before deploying.
7. Initialize SDK *after* validating rules. Example: `initializeApp(firebaseConfig)`, `getAuth(app)`, `getDatabase(app)`, followed only by validated `ref(db, allowedV3Path(...))`. `getAnalytics` is optional and browser-only; avoid collecting production analytics from preview.
8. Keep historical ORD-199688 ₹2,200 and ORD-341116 ₹16,800 unissued. Do not test invoice issuance with those cases.

**Never** migrate V1/V2.5 by pointing a V3 UI directly at older records or copying them without a reviewed mapping and explicit authorization.
