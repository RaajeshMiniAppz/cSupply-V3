/**
 * Operator-only CLI. Defaults to a harmless inspection/dry run.
 * Usage: GOOGLE_APPLICATION_CREDENTIALS=/secure/path/service-account.json node admin/provision-super-admins.mjs
 *        ... node admin/provision-super-admins.mjs --apply
 * Requires npm install --no-save firebase-admin and privileged credentials.
 * NEVER ship service-account keys in the frontend, website or ZIP.
 */
import {readFileSync} from 'node:fs';
const cfg=JSON.parse(readFileSync(new URL('./super-admins.json',import.meta.url),'utf8'));
const apply=process.argv.includes('--apply');
if(!apply){console.log('DRY RUN — no Firebase service connected or mutated.');console.log('Project:',cfg.firebaseProject,'Requested:',cfg.requestedAdminEmails.join(', '));console.log('For provisioning: verify email spelling, enable Auth accounts, confirm emailVerified, set GOOGLE_APPLICATION_CREDENTIALS and rerun --apply');process.exit(0)}
if(!process.env.GOOGLE_APPLICATION_CREDENTIALS)throw Error('Explicit GOOGLE_APPLICATION_CREDENTIALS required');
const {initializeApp,applicationDefault}=await import('firebase-admin/app');
const {getAuth}=await import('firebase-admin/auth');
initializeApp({credential:applicationDefault(),projectId:cfg.firebaseProject});
const admin=getAuth();
// All accounts must exist, have verified emails and match exact input before any mutation.
const users=await Promise.all(cfg.requestedAdminEmails.map(async email=>{
  const u=await admin.getUserByEmail(email);
  if(!u.emailVerified || u.disabled || u.email?.toLowerCase()!==email.toLowerCase())throw Error(`Verification/identity requirements not satisfied for ${email}`);
  return u;
}));
for(const u of users){
  const {csupplyV3SuperAdmin:obsoleteV3Claim,...existingClaims}=u.customClaims||{};
  await admin.setCustomUserClaims(u.uid,{...existingClaims,csupplyV3CAdmin:true});
  console.log(`V3 admin claim applied to verified UID ${u.uid}; user must refresh ID token / reauthenticate.`);
}
