# cSupply V3 — cAdmin page-by-page source and integration audit
Date: 2027-01-02
Project: csupply-fb75b
RTDB root: /Versions/Version3_0

## Method and evidence
Inspected current V3 frontend page functions, event handlers, Firebase v2 callable source, signed role validation, backend data paths and GitHub release workflows. Tests run through GitHub Actions. This is NOT a claim that every authenticated workflow was completed live, because the chat does not have an authorized cPanel browser session or all separately authorized test accounts. No actual invoices, customer approvals or receipts are created during this audit.

## cAdmin findings and fixes

| Page | Previous behavior / defect | Implemented source correction | Remaining live verification |
|---|---|---|---|
| Dashboard | Small, mostly static cAdmin scorecards | V3-only aggregated vendor, finance and pending-approval indicators | Sign in as both authorized cAdmins |
| Vendors | Create/activate now backed by verified ACTIVE callable; details added | Retained controlled Create/Activate, cAdmin vendor detail form, private attachments and selected-vendor context | Live cAdmin create/update, test Storage object IAM |
| Users & Roles | Role-assignment callable missing live; selected customer ID discarded on server | Persist and validate customer ID under selected vendor; reject unverified users and cAdmin reassignment; guide vendor/customer selection and refresh queue | Test cAdmin and Vendor Admin assignment plus cross-tenant denial |
| Approvals | Static navigation and count | Pending profile and issued-PI queues, vendor review navigation | Customer PI approval must require its separate authorized action |
| Audit | Role audit only | Combine role and commerce events with V3-only CSV export | Compare against server-written ledger/audit |
| Orders | Blank when no vendor; editing unavailable in cAdmin portal | Platform read-only overview, vendor navigation and cAdmin vendor-scoped editing | Place, accept, amend and cancel test orders using authorized V3 accounts |
| Products | Edit button missing within cAdmin portal | Enable cAdmin edits when vendor selected and role verified | Verify catalog writes and stock safeguards |
| Suppliers | Editing forms not scoped; customer could be shown form via route conditions | Show controls only for authorized vendor-context actors | Verify create/edit and vendor isolation |
| Customers | cAdmin portal did not expose customer editor | Enable selected-vendor cAdmin editor; customer-role link validated in assignment | Create customer, ensure no cross-tenant data |
| Special Prices | Contextless editor; customer assignment not fully connected | Require selected vendor, preserve product overrides with server pricing; cAdmin editing enabled | Recompute discounted totals and tax via backend |
| Proformas & Invoices | Empty platform view and missing cAdmin vendor editing | Platform overview + vendor-scoped issue actions; fixed invoice draft subtotal mapping; avoid printing draft invoice as issued tax invoice | Verify all lifecycle statuses and statutory compliance separately |
| Payments | Blank without vendor | Platform collections overview; vendor-scoped manual bank reconciliation | Negative tests for duplicate references and overpayments |
| Reports | Only one-vendor KPIs | Platform-wide summary, vendor detail and CSV export | Cross-check financial totals against source records |
| Data & Settings | Demo actions backend not deployed; tax form needs vendor | Release protected demo callable; selected-vendor tax form, retain scoped demo fixture seed/delete | Verify demo marker and independent cleanup |

## Firebase callable inventory findings
Before this patch, read-only live inventory returned ACTIVE for ensureV3BootstrapCAdmin, v3Commerce and manageV3Tenant; missing/not-accessible for assignV3UserRole and manageV3DemoData. The protected cAdmin core release workflow deploys only v3Commerce, assignV3UserRole and manageV3DemoData and verifies ACTIVE state.

## Hard security boundaries
- cAdmin requires verified Firebase Auth ID token with csupplyV3CAdmin claim.
- Vendor Admin/Staff roles require active V3 membership and tenant equality; only the appropriate role can mutate vendor data.
- Customer assignment must reference an existing active customer within the chosen V3 vendor.
- Client portal switching is visual context, never Firebase Auth impersonation.
- Firebase App Check enforced on trusted callables; missing App Check fails closed.
- No client-side direct tenant financial writes, no V1/V2.5 data imports or shared RTDB rule replacement.
- Demo fixture is in a separate tagged subtree, not a live vendor. The existing demo controls seed/delete only tagged fixtures; they do not create production vendor accounts.
- Vendor attachment upload requires separately validated private Storage IAM on the existing bucket. Public Storage rules are not opened.

## Release/acceptance gates
1. CI source tests and Vite build.
2. Playwright desktop Chromium/Firefox and mobile Android/iPhone smoke/regression.
3. Protected V3 Functions deployment, all callables ACTIVE in asia-southeast1.
4. Existing cPanel /v3/ only, with backup/rollback and App Check-enabled build. Hosting SSH secrets or an authorized cPanel session are needed to publish frontend.
5. Authenticated live role matrix: cAdmin, Vendor Admin, Staff, Customer, signed-out, cross-tenant. Execute only authorized synthetic V3 test transactions and reverse/clean them with audit.
6. Verify Store/PDF, PI approval, invoice issuance, payment reconciliation, customer-specific pricing, profile edit, tax configuration and private documents. Do not classify live acceptance as PASS without this evidence.

## Not yet complete
- Production-grade statutory GST/e-invoicing compliance and automated bank reconciliation integrations.
- Full history beyond bounded cAdmin summaries; these summarize up to 150 vendors and recent 100 records per tenant. For production scale, add paged analytics service.
- Live cross-role functional QA and Storage IAM acceptance pending authorized sessions.
- cPanel deployment if SSH values are not configured.

## Read-only production data-integrity audit — verified Jan 2, 2027
[Run 53248463502](https://github.com/RaajeshMiniAppz/cSupply-V3/actions/runs/53248463502) completed successfully after ensuring the Firebase Admin SDK connection is closed. No records were modified.

- V3 vendors: **1**, active vendors: **1**.
- Profiles: **3**, pending profiles: **1**.
- V3 memberships: **2**, both assigned **cAdmin**.
- Products, suppliers, customers, customer-pricing policies, orders, PIs, invoices and payments: **0** each.
- Role-audit entries checked: **4**.
- Demo fixture subtrees: **0**.
- All defined integrity findings, including missing tenant/customer links, invalid invoice totals and overpayments: **0 flags**.

**Interpretation:** This proves the current V3 data is sparse and passed the defined consistency checks; it does not prove live order-to-cash workflows because no transactional records exist. Do not invent a customer or invoice merely to make a dashboard look populated. Use authorized synthetic accounts in an isolated Firebase Emulator for negative-access/lifecycle testing, or explicitly tagged V3-only temporary QA data with a verified deletion plan before conducting any live financial test.
