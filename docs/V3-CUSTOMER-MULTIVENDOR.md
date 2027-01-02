# cSupply V3.20 — Multi-vendor Customer Management and Menu Persistence

## Tabs
**New Customer** creates one V3 global customer identity and assigns it to 1–30 selected active vendors. **Edit Customer** loads an existing global customer to update identity/contact fields and add further vendors. Existing links remain intact when adding new ones. Editing a pre-existing vendor-local customer may link its identity to the global directory after authorized migration.

## Data model
Canonical customer identity is recorded at `/Versions/Version3_0/customerDirectory/{customerId}` with a `vendorIds` map. Every linked vendor retains a distinct `/Versions/Version3_0/tenants/{vendorId}/customers/{customerId}` record, including its own status and historical ledger. Existing vendor-specific pricing and tax configurations, orders, proformas, invoices, collections, stock and audit are NOT copied between vendors.

Only the verified cAdmin can create or update global multi-vendor assignments. Vendor Admin may create/edit customers under its own vendor only. Backend writes are atomic within V3 via RTDB transaction, with checked vendor status and ID conflicts, a maximum of 30 vendors, no hard delete and audit trail.

For a user whose verified V3 **Customer** membership refers to the linked global customer ID, the customer portal exposes only vendors linked to that identity. `v3Commerce` verifies the original membership, the global vendor link and the matching vendor customer record before granting cross-vendor read access. Other roles cannot claim this multi-vendor shortcut.

## Menu
Reordering the cAdmin sidebar saves the exact order via trusted `v3Commerce.saveCAdminMenuOrder` under `uiPreferences/{authenticatedUid}/cAdminMenu`, and restores across sign-ins and devices. Browser storage remains fallback.

## Release and QA
- Current Firebase: `csupply-fb75b`, V3 RTDB root only.
- Run Node validation, desktop/mobile Playwright and isolated RTDB Emulator (Customer Save + Multi-vendor).
- Protected deploy **only** `manageV3CustomerVendors` and `v3Commerce`, then verify ACTIVE.
- Deploy V3.20 frontend from the GitHub built artifact to the existing `/v3/` cPanel location after backup; do not overwrite legacy versions.
- Live acceptance requires authorized cAdmin and Customer identities. Test multiple selected vendors, updates without loss of invoice data, invalid vendors, frozen links, cross-tenant denial and menu persistence on a second browser.
- Multi-vendor customer identity and vendor assignment are not a general identity-management invitation and do not grant Vendor Admin or Staff roles.
- For large numbers of customers or vendors, replace full V3-root transactional updates with dedicated indexed/paged customer services before scaling.

No real customer or financial transaction is created during CI.
