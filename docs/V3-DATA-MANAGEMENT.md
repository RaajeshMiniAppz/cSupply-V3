# V3 Super Admin → Settings → Data
The new Settings page includes **Populate Dummy Data** and **Delete Dummy Data** actions. They are available only to a verified Firebase V3 Super Admin. Clicking Check data status first contacts the trusted callable `manageV3DemoData`.

## Safety
- Uses the existing Firebase RTDB instance at `csupply-fb75b` and only `/Versions/Version3_0/demoFixtures/v3-demo-20270101`.
- Seed is an atomic create-if-absent operation. It will not overwrite an existing subtree.
- Delete checks the exact `datasetId`, `isDemo`, `schemaVersion`, `removableAsSingleSubtree` and `authoritativeBusinessData` marker inside an atomic transaction.
- Both actions require server-verified `csupplyV3SuperAdmin` and verified email, Firebase App Check, confirmation and an audit record.
- The UI also requires an explicit browser confirmation, and deletion requires typing `DELETE DEMO DATA`.
- Neither action provisions Auth identities, assigns tenant memberships or mutates real order/finance records.
- The dataset is **fixture-only**. It is NOT silently inserted into live business tables or displayed as operational revenue.

## Activation
The button calls a new Firebase Functions v2 callable `manageV3DemoData` in `asia-southeast1`. Source code alone is not enough; deploy and verify the callable in an authorized Firebase project environment with `firebase-functions` and `firebase-admin` dependencies and configured App Check. Make sure the `functions/v3-demo-fixture.mjs` file is packaged with the function.

No Firebase deployment workflow is automatically triggered by the source commit. Role claims and shared RTDB rules must be validated separately. Do not run a broad `firebase deploy` against the legacy environment.

## Testing
`npm test` covers fixture identity and marker validation. Playwright tests verify that the page appears and that preview users cannot activate the actions. Live authenticated end-to-end testing remains gated on deploying the trusted function and the Firebase V3 claims.
