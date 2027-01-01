/**
 * Firebase Cloud Functions v2 example — deploy separately only after security review.
 * Callable: assignV3UserRole. Trusted Admin SDK, NEVER imported into browser.
 * Requires firebase-functions and firebase-admin in the functions runtime.
 */
import {onCall,HttpsError} from 'firebase-functions/v2/https';
import {initializeApp,getApps} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {getDatabase} from 'firebase-admin/database';
import {isV3BootstrapEmail} from './v3-bootstrap-policy.mjs';
if(!getApps().length)initializeApp();
const ROOT='Versions/Version3_0';
const id=/^[A-Za-z0-9_-]{1,128}$/;
const tenantIdPattern=/^[A-Za-z0-9_-]{1,96}$/;
const roles=new Set(['customer','tenantStaff','tenantAdmin']);
export const assignV3UserRole=onCall({region:'asia-southeast1',enforceAppCheck:true},async request=>{
 const caller=request.auth;
 if(!caller)throw new HttpsError('unauthenticated','Sign in required');
 const {uid,tenantId,role}=request.data||{};
 if(typeof uid!=='string'||!id.test(uid)||typeof tenantId!=='string'||!tenantIdPattern.test(tenantId)||!roles.has(role))throw new HttpsError('invalid-argument','Invalid account, tenant or role');
 if(uid===caller.uid)throw new HttpsError('permission-denied','Self-assignment is prohibited');
 const db=getDatabase();
 const superAdmin=caller.token.email_verified===true&&caller.token.csupplyV3SuperAdmin===true;
 if(!superAdmin){
   const actor=(await db.ref(`${ROOT}/memberships/${caller.uid}`).get()).val();
   if(actor?.active!==true||actor.role!=='tenantAdmin'||actor.tenantId!==tenantId)throw new HttpsError('permission-denied','Vendor administrator access is required');
   if(!['customer','tenantStaff'].includes(role))throw new HttpsError('permission-denied','Only a Super Admin can appoint a Vendor Admin');
 }
 const target=await getAuth().getUser(uid);
 if(isV3BootstrapEmail(target.email))throw new HttpsError('permission-denied','This V3 bootstrap Super Admin account cannot be reassigned');
 if(target.disabled)throw new HttpsError('failed-precondition','Target account is disabled');
 const profile=(await db.ref(`${ROOT}/profiles/${uid}`).get()).val();
 if(!profile||profile.uid!==uid||profile.email!==target.email)throw new HttpsError('failed-precondition','Complete the new V3 profile first');
 const existing=(await db.ref(`${ROOT}/memberships/${uid}`).get()).val();
 if(existing?.tenantId&&existing.tenantId!==tenantId&&!superAdmin)throw new HttpsError('permission-denied','Cross-tenant reassignment requires Super Admin review');
 const auditKey=db.ref(`${ROOT}/roleAudit`).push().key;
 const now=Date.now();
 await db.ref(ROOT).update({
   [`memberships/${uid}`]:{active:true,tenantId,role,assignedBy:caller.uid,assignedAt:now},
   [`profiles/${uid}/status`]:'active',
   [`roleAudit/${auditKey}`]:{targetUid:uid,tenantId,role,actorUid:caller.uid,at:now,operation:'assign'}
 });
 return {ok:true,uid,tenantId,role};
});
