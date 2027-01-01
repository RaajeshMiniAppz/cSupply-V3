# cSupply V3 synthetic data — safe operator procedure

This is a **new, fictitious QA dataset**, not real orders, invoices, payments, user accounts or permissions.

## Location
Only `/Versions/Version3_0/demoFixtures/v3-demo-20270101` in the **existing** RTDB instance at `https://csupply-fb75b-default-rtdb.asia-southeast1.firebasedatabase.app`.

No separate Firebase is created. No older RTDB paths are ever read or written by the seeding script.

## Workflow
1. Keep `GOOGLE_APPLICATION_CREDENTIALS` in a secure operator environment; never store it in GitHub or the web app.
2. Install `firebase-admin` for the operator environment (not the browser).
3. Run `node admin/v3-demo-fixtures.mjs` for a no-network dry run.
4. Only after verifying Firebase RTDB rules and taking a backup, run `node admin/v3-demo-fixtures.mjs --seed --confirm=v3-demo-20270101` from that authorized environment.
5. Inspect the demo subtree using Firebase Console. It does not automatically enable customer checkout or admin actions.
6. Delete **only this exact dataset** using `node admin/v3-demo-fixtures.mjs --delete --confirm=v3-demo-20270101` once QA is finished.

The seed uses an atomic transaction that aborts if the path already exists. Deletion checks the marker, ID and schema before removal. This cannot delete a real tenant or invoice because it never addresses those collections.

The CI workflow never invokes the seed or delete action; it validates the fixture JSON only.
