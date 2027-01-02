# V3 Vendor Details and Protected Attachments

## Intended deployment
- Existing Firebase project: `csupply-fb75b`.
- RTDB legal/contact metadata: `/Versions/Version3_0/vendorPrivate/{tenantId}/details`.
- Private attachment metadata: `/Versions/Version3_0/vendorPrivate/{tenantId}/files/{fileId}`.
- Firebase Storage bucket: `csupply-fb75b.firebasestorage.app`.
- Private file objects: `cSupply/V3/vendorPrivate/{tenantId}/{fileId}/{safeFileName}`.

**These are separate from the vendor's customer-visible catalog and other tenant records.** The frontend never writes legal details or files directly; all operations pass through `manageV3Tenant` with signed cAdmin claim and App Check. Customers and vendor staff cannot call this vendor-details API. The file objects have no public URLs, and the UI downloads through an authenticated callable. No storage or RTDB security rules are published by this change.

## Data fields
Legal name, trading name, Indian PAN and GSTIN (or left blank for non-Indian businesses), address lines, city, state, postal code, country, HTTPS website, email, phone, alternative phone, contact person and notes.

Validation includes PAN/GSTIN structure, matching PAN/GSTIN where provided, HTTPS website, email, phone and Indian PIN formats. User-facing website and contact fields are escaped against HTML injection.

## Attachments
Allowed: JPEG/PNG/WebP photos, PDF, DOCX and XLSX documents. Max 4 MiB each and up to 20 files per vendor. Files are checked against extensions and basic file signature, but are **not malware-scanned**. No SVG/HTML/executable uploads. Downloads use forced attachment disposition for non-image files; photo preview remains private to authenticated cAdmin.

**Storage access prerequisite:** The runtime service account of `manageV3Tenant` must have permission to create/read/delete objects only in the approved V3 location. If not, file uploads/downloads fail without opening public storage rules. Configure a scoped IAM grant on the existing bucket after verifying the deployed runtime service account; do not change project-wide roles or expose the bucket publicly.

## Workflow
1. cAdmin opens Vendors, chooses **Vendor details** for a specific vendor.
2. **Get details** loads only `vendorPrivate/{tenantId}`; prior V1/V2.5 data is never imported.
3. Saving changes writes validated legal/contact data and a V3 audit event (field names, not PAN/GST values).
4. Upload/download/delete actions require an authenticated cAdmin session and create separate audit events.
5. Vendor status remains controlled by existing Create/Activate logic; editing details doesn't automatically activate a pending vendor.

## Release gates
- PR source tests, build, desktop and mobile browser checks must pass.
- Deploy only `functions:csupply-v3:manageV3Tenant` using the protected workflow; verify ACTIVE.
- Deploy the tested V3 frontend to cPanel `/v3/` with backup; no npm commands for end users.
- Live cAdmin acceptance: save a sample vendor's PAN/GSTIN/address/contact, upload a small photo/PDF, download both, delete the test files, and confirm unauthenticated/vendor/customer calls fail. Do not use real sensitive documents during initial tests.
- Existing shared RTDB rules, V1/V2.5 paths and legacy clients remain unchanged.

**Operational caveat:** Function deployment and static testing do not prove the runtime's Storage object permissions or all live UI flows; test them before declaring attachment functionality production-accepted.
