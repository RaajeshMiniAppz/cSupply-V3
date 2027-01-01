# Firebase V3 security gate

Tests execute against the local Firebase RTDB Emulator only.

Run: npm install --no-save firebase-tools @firebase/rules-unit-testing
Run: npx firebase emulators:exec --config firebase.emulator.json --only database --project demo-csupply-v3 'node --test tests/security/rules.test.mjs'

They do not upload rules, access production data, or change Auth claims.

Legacy-root rule migration must also pass historical V1/V2.5 client regression before publication.