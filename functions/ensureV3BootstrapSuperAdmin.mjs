/**
 * V3 bootstrap: verified Firebase Auth identities only, called after sign-in.
 * Uses the shared csupply-fb75b RTDB but touches only Versions/Version3_0.
 * Server-issued custom claim is the source of Super Admin authority.
 */
import {onCall,HttpsError} from 'firebase-functions/v2/https';
import {initializeApp,getApps} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {getDatabase} from 'firebase-admin/database';
import {isEligibleBootstrapAuthUser} from './v3-bootstrap-policy.mjs';
if(!getApps().length)initializeApp();
const ROOT='Versions/Version3_0';
export const ensureV3BootstrapSuperAdmin=onCall({region:'asia-southeast1',enforceAppCheck:true},async request=>{
 const caller=request.auth;
 if(!caller)throw new HttpsError('unauthenticated','Sign in required');
 const account=await getAuth().getUser(caller.uid);
 if(!isEligibleBootstrapAuthUser(account,caller.uid))
  throw new HttpsError('permission-denied','Verified V3 bootstrap account required');
 const db=getDatabase();
 const membershipNode=db.ref(ROOT+'/memberships/'+account.uid);
 const prior=(await membershipNode.get()).val();
 const changeNeeded=prior?.role!=='superAdmin'||prior?.active!==true||prior?.tenantId!=null;
 if(changeNeeded){
  const timestamp=Date.now();
  const auditKey=db.ref(ROOT+'/roleAudit').push().key;
  await db.ref(ROOT).update({
   ['memberships/'+account.uid]:{active:true,role:'superAdmin',tenantId:null,assignedAt:timestamp,assignedBy:'system:bootstrap',bootstrap:true},
   ['roleAudit/'+auditKey]:{operation:'bootstrapSuperAdmin',targetUid:account.uid,actorUid:account.uid,at:timestamp,previousRole:prior?.role||null,source:'verified-auth-identity'}
  });
 }
 const claims=account.customClaims||{};
 if(claims.csupplyV3SuperAdmin!==true)
  await getAuth().setCustomUserClaims(account.uid,{...claims,csupplyV3SuperAdmin:true});
 return {ok:true,role:'superAdmin',membershipOverridden:changeNeeded};
});
