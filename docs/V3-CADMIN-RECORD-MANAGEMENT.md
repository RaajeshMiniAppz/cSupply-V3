# cSupply V3 — cAdmin menu & non-destructive record management

## User experience
- Selecting **Vendor** in the cAdmin header scopes records to that vendor and **keeps Portal = cAdmin**. Switching portals is possible only by explicitly using the Portal dropdown.
- cAdmin menu includes **Suppliers**. Select **Rearrange menu** to drag menu entries or use Up/Down buttons; reordering is stored locally per signed-in cAdmin UID and browser. It does not grant/modify permissions.
- **Customers:** form supports name, email, phone, contact person, address lines, city, state, postal code, HTTPS website, and active/inactive status. Use **Edit details**, then Save; the customer ID is fixed during editing. **New customer** clears the form.
- **Suppliers:** add/edit with name, email, phone, active/inactive status. cAdmin can manage selected vendor's suppliers from the cAdmin portal.
- **Vendors:** edit vendor name, inspect/update legal details and attachments, freeze, archive and restore. Vendor IDs stay stable.
- **Users:** list active V3 profiles/memberships, edit displayName/phone/organization, freeze/archive/restore V3 account membership. Firebase Auth email or password are never edited by this screen.

## Soft-delete/freeze policy
All freezes and archives are **non-destructive** statuses:
- `active` permits normal operations; `frozen` and `archived` block future writes until explicit Restore.
- Vendor/customer/supplier status changes preserve RTDB records; they do not delete related catalog, customer agreements, orders, rental history, proformas, invoices, collections, or audit entries.
- User membership has `active=false` and `accessStatus=frozen|archived`; profile retains data and is marked frozen/archived. Restore returns it to active, conditional on verified, enabled Firebase Auth account.
- Existing invitations/role assignments cannot silently reactivate frozen or archived user membership.
- No deleteUser calls, hard deletes, or Auth disabling; protects existing Firebase project and older cSupply versions.
- Audits record actor UID, target kind/ID, vendor ID, action and timestamp.
- cAdmin cannot freeze itself or protected cAdmin identities; Vendor Admin cannot edit Vendor Admin accounts or another vendor's users.
- Historical documents remain available to authorized cAdmin in read-only vendor context.

## Deployment
Project: `csupply-fb75b`; database root: `/Versions/Version3_0`.
Backend deployment is limited to `csupply-v3` codebase and six specified callables. No shared RTDB rules or legacy functions are replaced. Frontend must be compiled with `VITE_V3_APPCHECK_SITE_KEY`, backed up and deployed specifically to `/v3/`.

## QA gates
Run Node security/source tests, Vite build and Playwright desktop/mobile smoke. Verify Firebase ACTIVE functions. Authenticated testing must use authorized test accounts in V3 or Firebase Emulator (including unauthenticated, cross-tenant and frozen-record denial), no actual financial mutations on live customers. Confirm freeze/restore preserves order and invoice relationships.

**Limitations:** cAdmin menu customization is local to the current browser, not synced to another device. Automated CI cannot prove live authenticated UI workflows without authorized sessions. The previously observed cPanel SSH-credential blocker still prevents automatic frontend deployment. Vendor attachment Storage IAM is a separate integration requirement.
