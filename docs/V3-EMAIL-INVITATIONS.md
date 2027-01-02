# V3 Email Invitations — Roles assigned after verified sign-in

## User-facing behavior
cAdmin can invite Vendor Admin, Vendor Staff, or Customer by entering an email under **Users & Roles → Invite users by email**. Vendor Admin can invite Vendor Staff and Customer for its own assigned vendor, but cannot appoint Vendor Admins. Customer roles must select an existing active customer under the vendor.

The invitation is a **pending role assignment**. It does not create a Firebase Auth user or send a notification email on its own. The invitee signs in with Google or uses **Create account** (email/password) from My Profile. Email/password signup sends a Firebase verification email. The invited user must verify the *same email address*, then sign in or click **I verified my email — refresh**. A trusted Firebase callable then creates/activates the V3 profile and membership automatically. The user does not need their UID entered manually by cAdmin.

## Security
- Project `csupply-fb75b`, `/Versions/Version3_0` only; no other Firebase project.
- Pending invites stored under `userInvitations/{sha256(normalizedEmail)}`, not user-controlled permissions.
- Both `manageV3Invitation` and `acceptV3Invitation` enforce App Check.
- Invitation creation requires signed cAdmin claim, or active Vendor Admin membership matching tenant.
- Vendor Admin cannot invite Vendor Admin or access other vendors.
- Activation requires **Firebase Admin-confirmed** emailVerified, non-disabled Auth user and matching normalized email; a browser email string cannot activate an invitation.
- Protected cAdmin accounts and existing cAdmin claims cannot be invited or reassigned; existing active membership of a different vendor/role cannot be overwritten.
- Customer membership requires a customer in the selected vendor with active status.
- Role activation creates a compliant V3 profile where none exists, without importing V1/V2 records.
- 30-day expiry, revoke before claim, server audit events and pending/redeemed status.
- Only trusted server callables write invitations and memberships; clients do not directly mutate roles.

## Deployment
Merge CI-verified release. Deploy only `functions:csupply-v3:manageV3Invitation,functions:csupply-v3:acceptV3Invitation,functions:csupply-v3:v3Commerce` through the protected workflow. Then publish App Check-enabled V3 frontend to `csupply.miniappz.in/v3/` after backup; cPanel SSH credentials remain a separate requirement.

## Acceptance tests to complete live
With authorized, **non-cAdmin** test identities (do not fabricate unapproved production Auth accounts): create an invitation, verify matching email, confirm automatic activation, check profile role and tenant restrictions, and verify unverified/incorrect email cannot claim it. Test invite expiry/revoke, duplicate email, cross-vendor denial and customer ID validation. Do not send unsolicited invitations to real people during test. Use Firebase Emulator for multi-role negative tests if authorized live accounts are unavailable.

## Limitation
These invitations are not outbound email invitations. Admin must communicate sign-up instructions to the intended user separately. Email verification is sent by Firebase during email/password sign-up or from the account's My Profile verification control.
