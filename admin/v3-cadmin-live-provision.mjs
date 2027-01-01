/**
 * Trusted V3 cAdmin provisioning and verification.
 * Read-only by default. Mutates ONLY two pre-approved V3 accounts if invoked with
 * --apply --confirm=ACTIVATE-CSUPPLY-V3-CADMIN from a protected environment.
 * NEVER put service-account keys in source, browser, or log output.
 */
import {createHash} from 'node:crypto';
import {initializeApp,applicationDefault,getApps} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {getDatabase} from 'firebase-admin/database';
import {V3_BOOTSTRAP_EMAILS,isEligibleBootstrapAuthUser} from '../functions/v3-bootstrap-policy.mjs';

const PROJECT='csupply-fb75b';
const DB_URL='https://csupply-fb75b-default-rtdb.asia-southeast1.firebasedatabase.app';
const ROOT='Versions/Version3_0';
const APPLY=process.argv.includes('--apply');
if(APPLY && (!process.argv.includes('--confirm=ACTIVATE-CSUPPLY-V3-CADMIN') || process.env.V3_CADMIN_RELEASE_APPROVED!=='true'))
  throw new Error('Explicit cAdmin release confirmation and protected workflow flag are required');
if(!process.env.GOOGLE_APPLICATION_CREDENTIALS)throw new Error('Trusted Google credentials required');
if(!getApps().length)initializeApp({credential:applicationDefault(),projectId:PROJECT,databaseURL:DB_URL});
const auth=getAuth(), db=getDatabase();
const hashUid=u=>createHash('sha256').update(u).digest('hex').slice(0,12);
const accounts=await Promise.all(V3_BOOTSTRAP_EMAILS.map(async email=>{
 const user=await auth.getUserByEmail(email);
 if(!isEligibleBootstrapAuthUser(user,user.uid)||user.email.toLowerCase()!==email)
   throw new Error('Bootstrap Auth account is disabled, unverified or mismatched for '+email);
 return {email,user};
}));
if(accounts.length!==2 || new Set(accounts.map(x=>x.user.uid)).size!==2)
 throw new Error('Exactly two distinct verified Firebase accounts are required');
const checked=[];
for(const item of accounts){
 const membership=(await db.ref(ROOT+'/memberships/'+item.user.uid).get()).val();
 const profile=(await db.ref(ROOT+'/profiles/'+item.user.uid).get()).val();
 checked.push({...item,membership,profile,
  ready:item.user.customClaims?.csupplyV3CAdmin===true &&
   item.user.customClaims?.csupplyV3SuperAdmin===undefined &&
   membership?.active===true && membership?.role==='cAdmin' && membership?.tenantId==null &&
   (!profile||profile.status==='active')});
}
const status=(row)=>({
 email:row.email,uidFingerprint:hashUid(row.user.uid),
 enabled:!row.user.disabled,emailVerified:row.user.emailVerified,
 cAdminClaim:row.user.customClaims?.csupplyV3CAdmin===true,
 obsoleteV3Claim:row.user.customClaims?.csupplyV3SuperAdmin===true,
 membershipRole:row.membership?.role||null,membershipActive:row.membership?.active===true,
 membershipTenant:row.membership?.tenantId||null,profileStatus:row.profile?.status||null,
 ready:row.ready
});
console.log(JSON.stringify({project:PROJECT,namespace:'/'+ROOT,mode:APPLY?'apply':'audit',
 before:checked.map(status)},null,2));
if(!APPLY){
 console.log(JSON.stringify({readOnly:true,allAccountsReady:checked.every(x=>x.ready),nextAction:checked.every(x=>x.ready)?'Both accounts already provisioned':'Use protected activate operation for eligible verified accounts'},null,2));
 process.exit(0);
}
for(const row of checked){
 if(row.ready)continue;
 const now=Date.now(), auditKey=db.ref(ROOT+'/roleAudit').push().key;
 const changes={
  ['memberships/'+row.user.uid]:{
    active:true,role:'cAdmin',tenantId:null,bootstrap:true,
    assignedBy:'system:protected-github-workflow',assignedAt:now
  },
  ['roleAudit/'+auditKey]:{
    operation:'protectedCAdminActivation',actorUid:'system:protected-github-workflow',
    targetUid:row.user.uid,previousRole:row.membership?.role||null,at:now
  }
 };
 if(row.profile && row.profile.status!=='active')changes['profiles/'+row.user.uid+'/status']='active';
 // Update only V3 membership, audit and existing profile status, never legacy cSupply branches.
 await db.ref(ROOT).update(changes);
 const {csupplyV3SuperAdmin:obsoleteV3Claim,...otherClaims}=row.user.customClaims||{};
 await auth.setCustomUserClaims(row.user.uid,{...otherClaims,csupplyV3CAdmin:true});
}
const final=[];
for(const row of checked){
 const user=await auth.getUser(row.user.uid);
 const membership=(await db.ref(ROOT+'/memberships/'+row.user.uid).get()).val();
 const profile=(await db.ref(ROOT+'/profiles/'+row.user.uid).get()).val();
 final.push({email:row.email,user,membership,profile,ready:
  user.customClaims?.csupplyV3CAdmin===true &&
  user.customClaims?.csupplyV3SuperAdmin===undefined &&
  membership?.active===true && membership?.role==='cAdmin' && membership?.tenantId==null &&
  (!profile||profile.status==='active')});
}
const summary=final.map(status);
console.log(JSON.stringify({mode:'verified-after-apply',accounts:summary},null,2));
if(!summary.every(x=>x.ready))throw new Error('Post-provisioning verification failed. Review V3 membership/claim state.');
console.log('SUCCESS: Both designated cAdmin accounts verified. Refresh ID tokens or sign in again.');
