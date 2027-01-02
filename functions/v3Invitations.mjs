import {onCall,HttpsError} from 'firebase-functions/v2/https';
import {initializeApp,getApps} from 'firebase-admin/app';
import {getDatabase} from 'firebase-admin/database';
import {getAuth} from 'firebase-admin/auth';
import {normalizeInvitationEmail,invitationKey,validateInvitationScope,sameMembership,V3_INVITATION_TTL_MS} from './v3-invitation-policy.mjs';
import {isV3BootstrapEmail} from './v3-bootstrap-policy.mjs';
if(!getApps().length)initializeApp();
const ROOT='Versions/Version3_0';
const ID=/^[A-Za-z0-9_-]{1,96}$/;
const cAdmin=a=>a?.token?.email_verified===true&&a?.token?.csupplyV3CAdmin===true;
const fail=(code,message)=>{throw new HttpsError(code,message)};
async function authorizeManager(actor,db,tenantId){
 if(!actor)fail('unauthenticated','Sign in required');
 if(actor.token.email_verified!==true)fail('permission-denied','Verify your email first');
 if(cAdmin(actor))return {cAdmin:true};
 const membership=(await db.ref(ROOT+'/memberships/'+actor.uid).get()).val();
 if(membership?.active!==true||membership.role!=='tenantAdmin')fail('permission-denied','Vendor Admin access required');
 if(tenantId&&membership.tenantId!==tenantId)fail('permission-denied','Cannot manage another vendor');
 return {cAdmin:false,tenantId:membership.tenantId};
}
async function validateTarget(db,scope){
 const vendor=(await db.ref(ROOT+'/tenants/'+scope.tenantId).get()).val();
 if(!vendor||vendor.status==='suspended')fail('failed-precondition','Vendor not available for invitations');
 if(scope.role==='customer'){
  const customer=(await db.ref(ROOT+'/tenants/'+scope.tenantId+'/customers/'+scope.customerId).get()).val();
  if(!customer||customer.status!=='active')fail('failed-precondition','Select an active customer under this vendor');
 }
}
export const manageV3Invitation=onCall({region:'asia-southeast1',enforceAppCheck:true},async request=>{
 const db=getDatabase(),d=request.data||{},action=d.action;
 const mgr=await authorizeManager(request.auth,db,d.tenantId);
 if(action==='list'){
  const data=(await db.ref(ROOT+'/userInvitations').limitToLast(250).get()).val()||{};
  const invitations=Object.fromEntries(Object.entries(data)
   .filter(([,v])=>mgr.cAdmin?(!d.tenantId||v.tenantId===d.tenantId):v.tenantId===mgr.tenantId)
   .map(([id,v])=>[id,{id,email:v.email,tenantId:v.tenantId,role:v.role,customerId:v.customerId||null,
     status:v.status,createdAt:v.createdAt,expiresAt:v.expiresAt,redeemedAt:v.redeemedAt||null}]));
  return {invitations};
 }
 if(action==='create'){
  let email,scope;try{
   email=normalizeInvitationEmail(d.email);
   scope=validateInvitationScope(d,mgr.cAdmin);
  }catch(e){fail('invalid-argument',e.message)}
  if(!mgr.cAdmin&&scope.tenantId!==mgr.tenantId)fail('permission-denied','Another vendor cannot be invited');
  if(isV3BootstrapEmail(email))fail('permission-denied','Protected cAdmin account cannot be invited into tenant roles');
  await validateTarget(db,scope);
  let target=null;
  try{target=await getAuth().getUserByEmail(email)}catch(e){if(e.code!=='auth/user-not-found')throw e}
  if(target){
   if(target.disabled||target.customClaims?.csupplyV3CAdmin===true)fail('permission-denied','Target account cannot be assigned');
   const prior=(await db.ref(ROOT+'/memberships/'+target.uid).get()).val();
   if(['frozen','archived'].includes(prior?.accessStatus))fail('permission-denied','Restore frozen or archived user access before inviting');
   if(prior?.active===true)fail('already-exists','This account has an active V3 role; use authorized role management');
  }
  const id=invitationKey(email),ref=db.ref(ROOT+'/userInvitations/'+id),now=Date.now();
  const invite={email,...scope,status:'pending',createdBy:request.auth.uid,createdAt:now,expiresAt:now+V3_INVITATION_TTL_MS};
  const result=await ref.transaction(old=>old?.status==='pending'&&old.expiresAt>now?undefined:invite,undefined,false);
  if(!result.committed)fail('already-exists','An unexpired invitation already exists for this email');
  await db.ref(ROOT+'/roleAudit').push({operation:'inviteV3User',actorUid:request.auth.uid,tenantId:scope.tenantId,role:scope.role,invitationId:id,at:now});
  return {ok:true,id,email,tenantId:scope.tenantId,role:scope.role,status:'pending'};
 }
 if(action==='revoke'){
  const id=d.id;
  if(typeof id!=='string'||! /^[a-f0-9]{64}$/.test(id))fail('invalid-argument','Invalid invitation ID');
  const ref=db.ref(ROOT+'/userInvitations/'+id),now=Date.now();
  const result=await ref.transaction(v=>v?.status==='pending'&&(mgr.cAdmin||v.tenantId===mgr.tenantId)?{...v,status:'revoked',revokedBy:request.auth.uid,revokedAt:now}:undefined,undefined,false);
  if(!result.committed)fail('failed-precondition','Invitation not pending or not authorized for this vendor');
  await db.ref(ROOT+'/roleAudit').push({operation:'revokeV3Invitation',actorUid:request.auth.uid,tenantId:result.snapshot.val().tenantId,invitationId:id,at:now});
  return {ok:true,status:'revoked'};
 }
 fail('invalid-argument','Unsupported invitation operation');
});

export const acceptV3Invitation=onCall({region:'asia-southeast1',enforceAppCheck:true},async request=>{
 const auth=request.auth;if(!auth)fail('unauthenticated','Sign in required');
 if(auth.token.email_verified!==true)fail('failed-precondition','Verify your email to activate an invitation');
 const user=await getAuth().getUser(auth.uid);
 if(user.disabled||!user.emailVerified||!user.email||isV3BootstrapEmail(user.email)||user.customClaims?.csupplyV3CAdmin===true)
  fail('permission-denied','This identity cannot accept an invitation');
 const email=normalizeInvitationEmail(user.email);
 if(normalizeInvitationEmail(auth.token.email||'')!==email)fail('permission-denied','Authenticated email mismatch');
 const db=getDatabase(),id=invitationKey(email),ref=db.ref(ROOT+'/userInvitations/'+id),now=Date.now();
 const invite=(await ref.get()).val();
 if(!invite)return {ok:true,activated:false,reason:'no-invitation'};
 if(invite.email!==email)fail('permission-denied','Invitation email does not match verified identity');
 if(invite.status==='redeemed'&&invite.claimedBy===user.uid){
  const membership=(await db.ref(ROOT+'/memberships/'+user.uid).get()).val();
  if(sameMembership(membership,invite))return {ok:true,activated:true,role:membership.role,tenantId:membership.tenantId};
 }
 if(invite.status!=='pending'&&!(invite.status==='claiming'&&invite.claimedBy===user.uid))
  return {ok:true,activated:false,reason:'not-pending'};
 if(invite.expiresAt<=now)return {ok:true,activated:false,reason:'expired'};
 const membershipRef=db.ref(ROOT+'/memberships/'+user.uid);
 const existing=(await membershipRef.get()).val();
 if(['frozen','archived'].includes(existing?.accessStatus))
  fail('permission-denied','Frozen or archived user access requires an administrator to restore it');
 if(existing?.active===true){
  if(sameMembership(existing,invite)&&invite.status==='pending')
   return {ok:true,activated:true,role:existing.role,tenantId:existing.tenantId};
  if(!(sameMembership(existing,invite)&&invite.status==='claiming'&&invite.claimedBy===user.uid))
   fail('permission-denied','An existing V3 membership must be reviewed by an administrator');
 }
 await validateTarget(db,invite);
 const profileRef=db.ref(ROOT+'/profiles/'+user.uid);
 const profile=(await profileRef.get()).val();
 if(profile&&normalizeInvitationEmail(profile.email)!==email)fail('permission-denied','Profile email mismatch');
 const claimed=await ref.transaction(v=>
   v?.email===email&&v.expiresAt>now&&
   (v.status==='pending'||v.status==='claiming'&&v.claimedBy===user.uid)?
   {...v,status:'claiming',claimedBy:user.uid,claimedAt:v.claimedAt||now}:undefined,undefined,false);
 if(!claimed.committed)fail('aborted','Invitation already claimed or no longer available');
 const membership={active:true,tenantId:invite.tenantId,role:invite.role,customerId:invite.customerId||null,
   assignedBy:invite.createdBy,assignedAt:now,invitationId:id,activatedBy:user.uid};
 const nextProfile=profile?{...profile,status:'active'}:{
   uid:user.uid,email,displayName:user.displayName||email.split('@')[0],phone:'',
   organization:'',requestedVendor:'',accountIntent:invite.role==='customer'?'customer':'vendor',
   status:'active',createdAt:now
 };
 const auditKey=db.ref(ROOT+'/roleAudit').push().key;
 try{
  // Atomic membership reservation prevents an invitation from overwriting a
  // concurrent cAdmin or Vendor Admin assignment.
  const result=await membershipRef.transaction(v=>v?.active===true?undefined:membership,undefined,false);
  if(!result.committed&&!sameMembership((await membershipRef.get()).val(),invite))
   fail('permission-denied','V3 membership changed while invitation was being activated');
  await db.ref(ROOT).update({
   ['profiles/'+user.uid]:nextProfile,
   ['userInvitations/'+id+'/status']:'redeemed',
   ['userInvitations/'+id+'/redeemedAt']:now,
   ['roleAudit/'+auditKey]:{operation:'activateV3Invitation',actorUid:user.uid,
      invitedBy:invite.createdBy,tenantId:invite.tenantId,role:invite.role,customerId:invite.customerId||null,invitationId:id,at:now}
  });
 }catch(e){
  if(e instanceof HttpsError)throw e;
  console.error('V3 invitation activation failed',e.code||e.message);
  fail('internal','Unable to activate invitation; sign in again to retry');
 }
 return {ok:true,activated:true,tenantId:invite.tenantId,role:invite.role,customerId:invite.customerId||null};
});
