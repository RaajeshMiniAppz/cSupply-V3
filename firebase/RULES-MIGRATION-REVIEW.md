# V3 RTDB rules — CANDIDATE ONLY / DO NOT DEPLOY DIRECTLY

The existing RTDB has a root-level `.read` which authorizes legacy `super_admin` claims. Any subtree rule under `/Versions/Version3_0` is ineffective for those legacy users until the root `.read` is removed.

This candidate removes root `.read`, reintroduces its legacy Super Admin grant only to pre-existing top-level branches, and defines a V3-specific branch. **Important compatibility change:** legacy reads of the complete database root will now be denied, even to legacy Super Admins. A V1/V2.5 compatibility audit must confirm old clients do not perform such reads. Existing child rules and write rules are retained structurally, but they have NOT been functionally tested.

V3 Super Admin claims are named `csupplyV3SuperAdmin`; legacy `super_admin` must NOT be honored for V3.

Deploy only after Firebase Emulator allow/deny tests for ALL versions, legacy-path compatibility tests, backup/export of existing rules, independent review, and rollback rehearsal. V3 UI is not production-secure until these rules and authenticated role claims are deployed. In this package, privileged changes are mediated by callable server functions and require App Check; these functions have NOT been deployed.

**Do not copy a V3 fragment over the existing rules**. Do not grant `.read:true` or `.write:true` at `/Versions`, `/Versions/Version3_0`, or database root.
