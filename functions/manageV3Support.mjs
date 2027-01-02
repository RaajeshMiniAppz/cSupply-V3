/**
 * cSupply V3 support tasks, App Check-enforced trusted callable.
 * All data is isolated under /Versions/Version3_0/supportTasks.
 * No direct client-side RTDB writes and no public attachment URLs.
 */
import {onCall,HttpsError} from 'firebase-functions/v2/https';
import {initializeApp,getApps} from 'firebase-admin/app';
import {getDatabase} from 'firebase-admin/database';
import {getStorage} from 'firebase-admin/storage';
import {randomUUID} from 'node:crypto';
import {validateVendorFile,VENDOR_MAX_FILE_BYTES} from './vendor-details-validation.mjs';
if(!getApps().length)initializeApp();
const ROOT='Versions/Version3_0',BUCKET='csupply-fb75b.firebasestorage.app';
const ID=/^[a-f0-9]{32}$/,MAX_FILES=5,MAX_LIST=300;
const fail=(code,message)=>{throw new HttpsError(code,message)};
export function supportTaskDescription(value){
 if(typeof value!=='string'||value.trim().length<3||value.trim().length>3000)
  throw Error('Describe the problem or requested correction in 3–3,000 characters');
 return value.trim();
}
export function supportTaskPage(value){
 const page=typeof value==='string'?value.split(/[?#]/,1)[0]:'';
 return page.length<=180&&/^\/[a-zA-Z0-9_./-]*$/.test(page)?page:'/v3/';
}
const publicFile=({id,name,contentType,byteLength,createdAt,createdBy})=>({id,name,contentType,byteLength,createdAt,createdBy});
const publicTask=(t,id)=>({id,description:t.description,status:t.status,page:t.page,
 createdAt:t.createdAt,updatedAt:t.updatedAt,reporterName:t.reporterName,
 reporterRole:t.reporterRole,reporterUid:t.reporterUid,
 closedAt:t.closedAt||null,closedByName:t.closedByName||null,
 closedByRole:t.closedByRole||null,
 attachments:Object.values(t.attachments||{}).map(publicFile)});
export const manageV3Support=onCall({region:'asia-southeast1',enforceAppCheck:true,timeoutSeconds:90,memory:'512MiB'},async request=>{
 const auth=request.auth;
 if(!auth)fail('unauthenticated','Sign in to submit or view support requests');
 const db=getDatabase(),data=request.data||{},action=data.action;
 const uid=auth.uid,isAdmin=auth.token.csupplyV3CAdmin===true&&auth.token.email_verified===true;
 const base=db.ref(ROOT+'/supportTasks'),now=Date.now();
 if(!['create','list','complete','reopen','upload','download'].includes(action))
  fail('invalid-argument','Unsupported support operation');
 if(action==='create'){
  let description;try{description=supportTaskDescription(data.description)}catch(e){fail('invalid-argument',e.message)}
  const profile=(await db.ref(ROOT+'/profiles/'+uid).get()).val()||{};
  let role='pending';
  if(isAdmin)role='cAdmin';
  else {
   const membership=(await db.ref(ROOT+'/memberships/'+uid).get()).val();
   if(membership?.active&&['customer','tenantAdmin','tenantStaff'].includes(membership.role))role=membership.role;
  }
  const actorName=String(auth.token.name||profile.displayName||auth.token.email||'Signed-in user').slice(0,120);
  const id=randomUUID().replaceAll('-','');
  const entry={description,status:'open',page:supportTaskPage(data.page),
    reporterUid:uid,reporterName:actorName,reporterRole:role,
    createdAt:now,updatedAt:now,attachments:{}};
  await base.child(id).set(entry);
  return {ok:true,id,status:'open'};
 }
 if(action==='list'){
  // Avoid a new shared RTDB .indexOn requirement; roles are filtered server-side.
  // Cap the response after sorting; future scale can use a V3-only indexed projection.
  const snap=await base.get();
  const eligible=Object.entries(snap.val()||{})
   .filter(([,t])=>isAdmin||t.reporterUid===uid)
   .map(([id,t])=>publicTask(t,id))
   .sort((a,b)=>b.createdAt-a.createdAt);
  return {items:eligible.slice(0,MAX_LIST),limited:eligible.length>MAX_LIST};
 }
 const id=data.id;
 if(typeof id!=='string'||!ID.test(id))fail('invalid-argument','Invalid support task ID');
 const record=base.child(id);
 const existing=(await record.get()).val();
 if(!existing)fail('not-found','Support task does not exist');
 if(!isAdmin&&existing.reporterUid!==uid)
  fail('permission-denied','You may only access your own requests');
 if(action==='complete'||action==='reopen'){
  if(!isAdmin)fail('permission-denied','Only cAdmin can change task status');
  const target=action==='complete'?'closed':'open';
  const name=String(auth.token.name||auth.token.email||'cAdmin').slice(0,120);
  const eventId=randomUUID().replaceAll('-','');
  const result=await record.transaction(current=>{
   const t=current??existing;
   if(!t||t.status===target)return;
   return {...t,status:target,updatedAt:now,
     ...(target==='closed'?{closedAt:now,closedBy:uid,closedByName:name,closedByRole:'cAdmin'}:
     {closedAt:null,closedBy:null,closedByName:null,closedByRole:null}),
     history:{...(t.history||{}),[eventId]:{action,actorUid:uid,actorRole:'cAdmin',at:now}}};
  },undefined,false);
  if(!result.committed)fail('failed-precondition','Task status has already changed; refresh the list');
  return {ok:true,id,status:target};
 }
 if(action==='upload'){
  if(existing.status!=='open')fail('failed-precondition','Reopen the task before uploading attachments');
  let file;try{file=validateVendorFile(data)}catch(e){fail('invalid-argument',e.message)}
  if(file.byteLength>VENDOR_MAX_FILE_BYTES)fail('invalid-argument','Attachment too large');
  const count=Object.keys(existing.attachments||{}).length;
  if(count>=MAX_FILES)fail('resource-exhausted','Maximum five attachments per support task');
  const fileId=randomUUID().replaceAll('-','');
  const path='cSupply/V3/supportTasks/'+id+'/'+fileId+'/'+file.fileName;
  const object=getStorage().bucket(BUCKET).file(path);
  try{
   await object.save(file.binary,{resumable:false,validation:'crc32c',metadata:{
    contentType:file.contentType,cacheControl:'private, no-store',
    contentDisposition:'attachment; filename="'+file.fileName+'"',
    metadata:{v3SupportTaskId:id,v3FileId:fileId,uploadedBy:uid}
   }});
   const meta={id:fileId,name:file.fileName,contentType:file.contentType,
    byteLength:file.byteLength,objectPath:path,createdAt:now,createdBy:uid};
   const tx=await record.transaction(current=>{
    const t=current??existing;
    if(!t||t.status!=='open'||Object.keys(t.attachments||{}).length>=MAX_FILES)return;
    return {...t,updatedAt:now,attachments:{...(t.attachments||{}),[fileId]:meta}};
   },undefined,false);
   if(!tx.committed){
    await object.delete({ignoreNotFound:true}).catch(()=>{});
    fail('failed-precondition','Task was closed or attachment limit reached');
   }
  }catch(e){
   await object.delete({ignoreNotFound:true}).catch(()=>{});
   if(e instanceof HttpsError)throw e;
   console.error('V3 support attachment store error',e.code||e.message);
   fail('internal','Unable to store attachment; check private Firebase Storage access');
  }
  return {ok:true,id,file:publicFile({id:fileId,name:file.fileName,contentType:file.contentType,byteLength:file.byteLength,createdAt:now,createdBy:uid})};
 }
 const fileId=data.fileId;
 if(typeof fileId!=='string'||!ID.test(fileId))fail('invalid-argument','Invalid attachment ID');
 const meta=existing.attachments?.[fileId];
 if(!meta||meta.id!==fileId||
  typeof meta.objectPath!=='string'||
  !meta.objectPath.startsWith('cSupply/V3/supportTasks/'+id+'/'+fileId+'/'))
  fail('not-found','Support attachment does not exist');
 if(meta.byteLength>VENDOR_MAX_FILE_BYTES)fail('failed-precondition','Attachment exceeds supported download size');
 try{
  const [binary]=await getStorage().bucket(BUCKET).file(meta.objectPath).download();
  if(binary.length!==meta.byteLength)fail('data-loss','Attachment length mismatch');
  return {ok:true,name:meta.name,contentType:meta.contentType,base64:binary.toString('base64')};
 }catch(e){
  if(e instanceof HttpsError)throw e;
  console.error('V3 support attachment read error',e.code||e.message);
  fail('unavailable','Unable to download support attachment');
 }
});
