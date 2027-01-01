# cSupply V3.5 — live integration / security gates

## Approved namespace
Firebase project: `csupply-fb75b`; database `https://csupply-fb75b-default-rtdb.asia-southeast1.firebasedatabase.app`.
Only V3 root: `/Versions/Version3_0`.

### Suggested V3 structure — PROPOSED, NOT CREATED
```
Versions/Version3_0/
  metadata/schemaVersion
  tenants/{tenantId}/
    settings/
    catalog/{productId}/
    customers/{customerId}/
    orders/{orderId}/
    rentals/{rentalId}/
    fulfillment/{shipmentId}/
    documents/{documentId}/
    payments/{paymentId}/
    audit/{eventId}/
  userTenants/{uid}/{tenantId}/
```
The above schema is not a verified representation of existing production schemas. It requires versioning, normalization and migration review. Avoid storing sensitive or cross-tenant data in the root listing.

## Gate A — Identity / isolation
- Confirm current Firebase Auth providers, custom claims, tenant membership and provider sessions.
- Inspect **actual** RTDB rules with read access in console or authorized tooling. Do not overwrite global rules merely to add V3.
- Test authenticated customer, tenant staff, tenant admin and super admin accounts **from at least two tenants**.
- Unauthorized cross-tenant read/write attempts must be denied by server-side rules.
- Never use the interface's `Preview` role selector to assign permissions.
- Check indexes, query authorization, document paths and metadata leaks.

## Gate B — Domain enforcement
- Server functions must validate pricing, delivery fee, taxes, commission, account terms, stock reservation and rental availability.
- Implement overlap checks on authoritative asset reservations and retry/idempotency rules.
- State machines: order, commercial approval, billing, fulfillment, delivery confirmation, payment, rental.
- Proformas/invoices require immutable document lineage, explicit approved issuance, audits, revision and freeze rules.
- Payment allocations require verified receipt, consistency with invoice balances and tenant ownership.
- Preserve consolidated invoice source-order allocations and parent-only rental charge semantics.

## Gate C — Production readiness
- Existing frozen V1 and V2.5 datasets must remain untouched. No copying/migration without separate approval.
- Historical regression records: ORD-199688 ₹2,200 Unissued and ORD-341116 ₹16,800 Unissued.
- Validate desktop 1440/1024 and mobile 390/360 layouts, navigation, every action, loading/error/empty states, no horizontal overflow.
- Validate 128+ concurrency, duplicate submissions, access controls, PDF and idempotent retries.
- Staging pilot, data reconciliation, rollback, deployment approval before enabling writes.

## Adapter implementation
`src/v3-readonly-api.js` exposes only `createV3ReadOnlyApi({getIdToken,fetchImpl,enabled})`. It rejects use by default. When deliberately enabled after access review, it can only `GET` allowlisted resources under `/Versions/Version3_0/tenants/{tenantId}` and requires an authentication token. A permitted tenant ID **does not** itself prove tenant authorization: RTDB rules must verify membership.

No live SDK initialization or browser-side financial actions are connected in the current prototype.
