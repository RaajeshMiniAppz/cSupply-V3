# cSupply V3 Support & Corrections

## What users see
A persistent floating **Support** button on every V3 page (desktop/mobile, including the welcome screen). Opening the dialog displays:
- **New task:** Description textarea and optional multiple screenshot/document attachments. Attachment types JPG, PNG, WebP, PDF, DOCX and XLSX. Maximum five files, 4 MB each.
- **Open items** and **Closed items:** scrollable lists. Regular users see only tasks they submitted. A signed-out visitor sees a sign-in prompt, not other users' tasks.
- Each task shows original description, submission date, page pathname, reporter role and attachment download links. Closed tasks show completing cAdmin name and role.

In cAdmin portal, **Supports** appears as a main navigation page. Open tasks have **Mark done** checkboxes. Once checked, a trusted callable changes status to Closed, moving them out of Open while preserving original description, attachments and completion audit. cAdmin can switch to Closed and **Reopen** an item.

## Firebase and security
All records in the existing project `csupply-fb75b`, RTDB path `/Versions/Version3_0/supportTasks/{taskId}`. Uploaded attachments are privately stored in the existing Firebase Storage bucket `csupply-fb75b.firebasestorage.app`, path `cSupply/V3/supportTasks/{taskId}/{fileId}/{filename}`. No public or signed URLs.

All actions use the App Check-enforced v2 callable `manageV3Support`; there are **no direct client RTDB writes**. Authenticated users may create and view their own items and download their own attachments. Only verified V3 `csupplyV3CAdmin` may list every item, mark completed or reopen. Server records authenticated UID, name/role, created/completed timestamps and immutable in-record status history. File extensions and file signatures are checked server-side. Files are stored with private no-store metadata and are downloaded via the callable after ownership authorization.

Caution: The runtime Cloud Function service identity must have create/read/delete permissions for objects in the existing Firebase Storage bucket. Missing permissions cause attachment upload/download failures; **do not make Storage public** to work around the blocker. PDFs and office files are not malware-scanned, so download only trusted material.

## QA
Run source regression, Vite build, desktop/mobile Playwright smoke and isolated RTDB Emulator integration for create, owner list isolation, admin checklist completion, closed history, reopen, invalid upload and unauthenticated denial.

## Deployment
Deploy only `functions:csupply-v3:manageV3Support` and `functions:csupply-v3:v3Commerce` through the protected workflow; verify both ACTIVE in Singapore. Then deploy the tested V3 frontend to the same `/v3/` document root with backup/rollback. Existing cPanel API token or SSH environment secrets must be available; otherwise do not claim live website release. Do not modify shared RTDB rules, legacy versions or financial data.

## Limit
Lists return the 300 most recent support tasks, with backend ownership filtering. Pagination and advanced search can be implemented as volume increases. The initial cAdmin menu order is automatically migrated by appending Supports to prior saved menu orders.
