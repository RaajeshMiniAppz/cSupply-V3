/** V3-only non-destructive lifecycle and account profile administration. */
import {onCall,HttpsError} from 'firebase-functions/v2/https';
import {initializeApp,getApps} from 'firebase-admin/app';
import {getDatabase} from 'firebase-admin/database';
import {getAuth} from 'firebase-admin/auth';
import {isV3BootstrapEmail} from './v3-bootstrap-policy.mjs';
if(!getApps().length)initializeApp();
const ROOT='Versions/Version3_0';
const ID=/^[A-Za-z0-9_-]{1,128}$/;
const STATE=new Set(['frozen','archived','active']);
const fail=(code,message)=>{throw new HttpsError(code,message)};
const validId=v=>typeof v==='string'&&ID.test(v);
const clean=(v,max)=>typeof v==='string'&&v.trim().length<=max?v.trim():null;
async function callerContext(actor,db,tenantId){
 if(!actor)fail('unauthenticated','Sign in required');
 if(actor.token.email_verified!==true)fail('permission-denied','Verified email required');
 if(actor.token.csupplyV3CAdmin===true)return {admin:true,role:'cAdmin'};
 const m=(await db.ref(ROOT+'/memberships/'+actor.uid).get()).val();
 if(m?.active!==true||m.role!=='tenantAdmin'||m.tenantId!==tenantId)
   fail('permission-denied','An active Vendor Admin for this vendor is required');
 const vendor=(await db.ref(ROOT+'/tenants/'+tenantId).get()).val();
 if(!vendor||vendor.status!=='active')fail('failed-precondition','Vendor is not active');
 return {admin:false,role:m.role,tenantId};
}
function safeView(uid,profile,membership){
 return {uid,email:profile.email||'',displayName:profile.displayName||'',phone:profile.phone||'',
   organization:profile.organization||'',profileStatus:profile.status||'pending',
   role:membership?.role||'unassigned',tenantId:membership?.tenantId||null,
   customerId:membership?.customerId||null,active:membership?.active===true,
   accessStatus:membership?.accessStatus||(membership?.active?'active':'pending')};
}
export const manageV3Lifecycle=onCall({region:'asia-southeast1',enforceAppCheck:true},async request=>{
 const d=request.data||{},db=getDatabase(),tenantId=d.tenantId,action=d.action;
 const isList=action==='listUsers';
 if(!isList&&!['setStatus','editUser'].includes(action))fail('invalid-argument','Unknown management operation');
 if(tenantId!=null&&!validId(tenantId))fail('invalid-argument','Invalid vendor');
 const ctx=await callerContext(request.auth,db,tenantId);
 if(isList){
   const [pSnap,mSnap]=await Promise.all([db.ref(ROOT+'/profiles').get(),db.ref(ROOT+'/memberships').get()]);
   const profiles=pSnap.val()||{},memberships=mSnap.val()||{};
   const rows=Object.entries(profiles).filter(([uid,p])=>{
     const m=memberships[uid];
     if(ctx.admin)return !tenantId||m?.tenantId===tenantId||p.requestedVendor===tenantId;
     return m?.tenantId===ctx.tenantId;
   }).slice(0,300).map(([uid,p])=>safeView(uid,p,memberships[uid]));
   return {users:rows,limited:rows.length>=300};
 }
 const kind=d.kind,recordId=d.id;
 if(!['vendor','customer','supplier','user'].includes(kind))
   fail('invalid-argument','Unknown record type');
 if(!validId(recordId))fail('invalid-argument','Invalid record ID');
 if(kind!=='vendor'&&!validId(tenantId))fail('invalid-argument','Select a vendor first');
 if(kind==='vendor'&&!ctx.admin)fail('permission-denied','Only cAdmin can manage vendor status');
 if(action==='editUser'){
   if(kind!=='user')fail('invalid-argument','Edit user requires user kind');
   if(recordId===request.auth.uid)fail('permission-denied','Self-modification is not allowed here');
   const target=await getAuth().getUser(recordId);
   if(isV3BootstrapEmail(target.email)||target.customClaims?.csupplyV3CAdmin===true)
     fail('permission-denied','Protected cAdmin accounts cannot be modified');
   const membership=(await db.ref(ROOT+'/memberships/'+recordId).get()).val();
   if(!ctx.admin&&(membership?.tenantId!==ctx.tenantId||!['customer','tenantStaff'].includes(membership.role)))
     fail('permission-denied','Cannot edit users outside your vendor/role authority');
   if(ctx.admin&&membership?.tenantId!==tenantId)fail('permission-denied','User does not belong to selected vendor');
   const profileRef=db.ref(ROOT+'/profiles/'+recordId),profile=(await profileRef.get()).val();
   if(!profile)fail('not-found','V3 user profile not found');
   const displayName=clean(d.displayName,100),phone=clean(d.phone??'',30),organization=clean(d.organization??'',120);
   if(!displayName||displayName.length<2||phone==null||organization==null)
     fail('invalid-argument','Invalid user display name or contact fields');
   const now=Date.now();
   await profileRef.update({displayName,phone,organization,updatedBy:request.auth.uid,updatedAt:now});
   await db.ref(ROOT+'/roleAudit').push().set({operation:'editV3UserProfile',actorUid:request.auth.uid,targetUid:recordId,tenantId,at:now});
   return {ok:true,uid:recordId};
 }
 if(!STATE.has(d.status))fail('invalid-argument','Choose Freeze, Archive or Restore');
 const next=d.status,now=Date.now(),actor=request.auth.uid;
 if(kind==='vendor'){
   const ref=db.ref(ROOT+'/tenants/'+recordId);
   const tx=await ref.transaction(v=>{
     if(!v)return;
     if(v.status===next)return;
     const restore=next==='active';
     return {...v,status:next,accessState:next,previousStatus:restore?null:(v.status||'pending'),
       lifecycleBy:actor,lifecycleAt:now};
   },undefined,false);
   if(!tx.committed)fail('failed-precondition','Vendor missing or already has this status');
 }else if(kind==='user'){
   if(recordId===actor)fail('permission-denied','Cannot freeze your own account');
   const target=await getAuth().getUser(recordId);
   if(isV3BootstrapEmail(target.email)||target.customClaims?.csupplyV3CAdmin===true)
     fail('permission-denied','Protected cAdmin accounts cannot be frozen');
   if(next==='active'&&(target.disabled||!target.emailVerified))fail('failed-precondition','User email must be verified and account enabled');
   const ref=db.ref(ROOT+'/memberships/'+recordId);
   const existing=(await ref.get()).val();
   if(!existing?.tenantId||existing.tenantId!==tenantId)fail('permission-denied','User is not assigned to this vendor');
   if(!ctx.admin&&!['customer','tenantStaff'].includes(existing.role))
     fail('permission-denied','Vendor Admin cannot freeze a Vendor Admin');
   if(existing.active===(next==='active')&&existing.accessStatus===next)
     fail('failed-precondition','User already has this access state');
   const tx=await ref.transaction(v=>{
     if(!v||v.tenantId!==tenantId||v.role!==existing.role)return;
     return {...v,active:next==='active',accessStatus:next,lifecycleBy:actor,lifecycleAt:now,
       previousAccessStatus:next==='active'?null:(v.accessStatus||'active')};
   },undefined,false);
   if(!tx.committed)fail('aborted','User access changed concurrently');
   const profileRef=db.ref(ROOT+'/profiles/'+recordId);
   const profile=(await profileRef.get()).val();
   if(profile)await profileRef.update({status:next==='active'?'active':next,updatedBy:actor,updatedAt:now});
 }else{
   const collection=kind==='customer'?'customers':'suppliers';
   const ref=db.ref(ROOT+'/tenants/'+tenantId+'/'+collection+'/'+recordId);
   const tx=await ref.transaction(v=>{
     if(!v||v.status===next)return;
     return {...v,status:next,previousStatus:next==='active'?null:(v.status||'active'),
       lifecycleBy:actor,lifecycleAt:now,updatedBy:actor,updatedAt:now};
   },undefined,false);
   if(!tx.committed)fail('failed-precondition','Record missing or already has this status');
 }
 await db.ref(ROOT+'/roleAudit').push().set({operation:'v3LifecycleStatus',kind,actorUid:actor,
   tenantId:kind==='vendor'?recordId:tenantId,targetId:recordId,status:next,at:now});
 return {ok:true,kind,id:recordId,status:next};
});
