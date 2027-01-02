import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {normalizeInvitationEmail,invitationKey,validateInvitationRole,validateInvitationScope,sameMembership,V3_INVITATION_TTL_MS} from '../../functions/v3-invitation-policy.mjs';
const fn=readFileSync(new URL('../../functions/v3Invitations.mjs',import.meta.url),'utf8');
const ui=readFileSync(new URL('../../src/commerce-main.js',import.meta.url),'utf8');
const index=readFileSync(new URL('../../functions/index.mjs',import.meta.url),'utf8');
const ws=readFileSync(new URL('../../functions/v3Commerce.mjs',import.meta.url),'utf8');
test('email keys are case insensitive, no raw email in RTDB key',()=>{
 assert.equal(normalizeInvitationEmail('  USER@Example.COM '),'user@example.com');
 assert.equal(invitationKey('USER@example.com'),invitationKey('user@EXAMPLE.com'));
 assert.match(invitationKey('abc@example.com'),/^[a-f0-9]{64}$/);
 assert.throws(()=>normalizeInvitationEmail('invalid'),/valid email/);
});
test('only cAdmin can preassign Vendor Admin, Vendor Admin can invite own customers/staff',()=>{
 assert.equal(validateInvitationRole('tenantAdmin',true),'tenantAdmin');
 assert.throws(()=>validateInvitationRole('tenantAdmin',false),/Only cAdmin/);
 assert.equal(validateInvitationRole('tenantStaff',false),'tenantStaff');
 assert.throws(()=>validateInvitationScope({tenantId:'bad/id',role:'customer',customerId:'abc'},true),/vendor/);
 assert.throws(()=>validateInvitationScope({tenantId:'sample',role:'customer'},true),/customer/);
});
test('membership match requires active, same vendor, role and customer',()=>{
 const x={tenantId:'vendor-one',role:'customer',customerId:'cust-1'};
 assert.equal(sameMembership({active:true,...x},x),true);
 assert.equal(sameMembership({active:true,...x,tenantId:'vendor-two'},x),false);
 assert.equal(sameMembership({active:false,...x},x),false);
});
test('invites expire, remain server controlled, and rely on verified Firebase identity',()=>{
 assert.equal(V3_INVITATION_TTL_MS,30*24*60*60*1000);
 for(const named of ['manageV3Invitation','acceptV3Invitation'])assert.ok(index.includes(named));
 assert.match(fn,/enforceAppCheck:true/);
 assert.match(fn,/email_verified!==true/);
 assert.match(fn,/!user\.emailVerified/);
 assert.match(fn,/getAuth\(\)\.getUser\(auth\.uid\)/);
 assert.match(fn,/auth\.token\.email/);
 assert.match(fn,/invitationKey\(email\)/);
 assert.match(fn,/userInvitations/);
 assert.match(fn,/isV3BootstrapEmail\(email\)/);
});
test('vendor scope and active customer are verified by server and not by UI',()=>{
 assert.match(fn,/membership\.tenantId!==tenantId/);
 assert.match(fn,/membership\.tenantId!==tenantId|membership\.tenantId!==tenantId/);
 assert.match(fn,/customer\.status!=='active'/);
 assert.match(fn,/v\.tenantId===mgr\.tenantId/);
 assert.match(fn,/v\.tenantId===mgr\.tenantId|v\.tenantId===mgr\.tenantId/);
 assert.match(fn,/existing\?\.active===true/);
 assert.match(fn,/roleAudit/);
});
test('accept does not impersonate or override protected cAdmin identities',()=>{
 assert.match(fn,/user\.customClaims\?\.csupplyV3CAdmin===true/);
 assert.match(fn,/existing\?\.active===true/);
 assert.match(fn,/existing V3 membership/);
 assert.match(fn,/claimedBy:user\.uid/);
 assert.match(fn,/activatedBy:user\.uid/);
 assert.match(fn,/invite\.email!==email/);
});
test('invite email form is linked to secure callable; signup/verification and automatic activation available',()=>{
 assert.match(ui,/v3-invite-user-form/);
 assert.match(ui,/action:'create',email:d\.email/);
 assert.match(ui,/action:'revoke'/);
 assert.match(ui,/action:'list'/);
 assert.match(ui,/acceptV3Invitation/);
 assert.match(ui,/createUserWithEmailAndPassword/);
 assert.match(ui,/sendEmailVerification/);
 assert.match(ui,/check-verification/);
 assert.match(ui,/Select an active customer/);
});
test('invitations create profiles and memberships in V3 only',()=>{
 assert.match(fn,/const ROOT='Versions\/Version3_0'/);
 assert.match(fn,/memberships\/'\+user\.uid/);
 assert.match(fn,/profiles\/'\+user\.uid/);
 assert.match(fn,/invitationId:id/);
 assert.match(fn,/\['userInvitations\/\+'\+id\+'\/status'\]:'redeemed'/);
 assert.doesNotMatch(fn,/setCustomUserClaims/);
 assert.doesNotMatch(fn,/super_admin/);
});
test('cAdmin pending-email verification is determined with Firebase Admin API',()=>{
 assert.match(ws,/getAuth\(\)\.getUsers/);
 assert.match(ws,/emailVerified:user\.emailVerified/);
 assert.match(ui,/Verification status unavailable/);
});
