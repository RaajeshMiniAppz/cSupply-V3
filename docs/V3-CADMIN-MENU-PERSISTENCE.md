# V3 cAdmin menu persistence

cAdmin can select **Rearrange menu**, drag any sidebar page or use ↑/↓, then **Finish arranging**. Each change is immediately persisted under `/Versions/Version3_0/uiPreferences/{authenticatedUid}/cAdminMenu/order` through trusted `v3Commerce` action `saveCAdminMenuOrder`. The prior localStorage order remains an offline/browser fallback. On future sign-in or another device, the persisted account order is restored from `getAdminWorkspace.menuOrder`. If a future version introduces new pages, they are appended rather than silently removed. Menu changes do not alter cAdmin permissions or tenant data.

Security: verified Firebase Auth `csupplyV3CAdmin` claim and App Check required, strict validation of the entire unique page permutation, no client-side direct RTDB writes. Server path is scoped to the authenticated UID. No legacy V1/V2.5 Firebase data or rules altered.

Release: protected V3-only deployment of `v3Commerce`, then App Check-enabled V3 frontend deployment to `csupply.miniappz.in/v3/`. If hosting credentials unavailable, deliver verified GitHub Actions artifact. Validate source tests and desktop/mobile Playwright, then signed-in cAdmin cross-device restoration acceptance. Live account testing remains necessary before claiming it works in production hosting.
