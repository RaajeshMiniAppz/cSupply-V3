/** Firebase Functions v2 — deploy only after review, to existing csupply-fb75b. */
import {onCall,HttpsError} from 'firebase-functions/v2/https';
import {initializeApp,getApps} from 'firebase-admin/app';
import {getDatabase} from 'firebase-admin/database';
import {getStorage} from 'firebase-admin/storage';
import {randomUUID} from 'node:crypto';
import {validateVendorDetails,validateVendorFile,VENDOR_MAX_FILE_BYTES} from './vendor-details-validation.mjs';
if(!getApps().length) initializeApp();
const ROOT='Versions/Version3_0';
export const manageV3Tenant=onCall({region:'asia-southeast1',enforceAppCheck:true,timeoutSeconds:90,memory:'512MiB'},async request=>{
 const auth=request.auth;
 if(!auth||auth.token.email_verified!==true||auth.token.csupplyV3CAdmin!==true)
   throw new HttpsError('permission-denied','Verified V3 cAdmin required');
 const {action,tenantId,name,status}=request.data||{};
 if(typeof tenantId!=='string'||!(/^[A-Za-z0-9_-]{1,96}$/).test(tenantId))
   throw new HttpsError('invalid-argument','Invalid vendor ID');
 const db=getDatabase();const node=db.ref(`${ROOT}/tenants/${tenantId}`);const now=Date.now();
 const audit=db.ref(`${ROOT}/roleAudit`).push();
 if(action==='create'){
   if(typeof name!=='string'||name.trim().length<2||name.trim().length>120)
      throw new HttpsError('invalid-argument','Invalid vendor name');
   const result=await node.transaction(old=>old===null?{name:name.trim(),status:'pending',createdAt:now,createdBy:auth.uid}:undefined);
   if(!result.committed)throw new HttpsError('already-exists','Vendor ID exists');
   await audit.set({operation:'createTenant',actorUid:auth.uid,tenantId,at:now});
   return {ok:true,tenantId};
 }
 if(action==='update'){
   if(typeof name!=='string'||name.trim().length<2||name.trim().length>120)
      throw new HttpsError('invalid-argument','Invalid vendor name');
   const old=(await node.get()).val();
   if(!old)throw new HttpsError('not-found','Vendor does not exist');
   if(['frozen','archived'].includes(old.status))
      throw new HttpsError('failed-precondition','Restore vendor before editing its name');
   await node.update({name:name.trim(),updatedAt:now,updatedBy:auth.uid});
   await audit.set({operation:'updateVendorName',actorUid:auth.uid,tenantId,at:now});
   return {ok:true,tenantId,name:name.trim()};
 }
 if(action==='status'){
   if(!['active','suspended'].includes(status))throw new HttpsError('invalid-argument','Invalid status');
   const existing=await node.get();if(!existing.exists())throw new HttpsError('not-found','Vendor not found');
   if(['frozen','archived'].includes(existing.val()?.status))
     throw new HttpsError('failed-precondition','Restore vendor using the dedicated lifecycle action');
   await node.update({status,updatedAt:now,updatedBy:auth.uid});
   await audit.set({operation:'tenantStatus',actorUid:auth.uid,tenantId,status,at:now});
   return {ok:true,tenantId,status};
 }
 const privateRoot=db.ref(`${ROOT}/vendorPrivate/${tenantId}`);
 if(['getDetails','saveDetails','uploadFile','readFile','deleteFile'].includes(action)){
   const exists=await node.child('name').get();
   if(!exists.exists())throw new HttpsError('not-found','Vendor does not exist');
 }
 if(action==='getDetails'){
   const snap=await privateRoot.get();
   const data=snap.val()||{};
   return {ok:true,tenantId,details:data.details||{},files:data.files||{}};
 }
 if(action==='saveDetails'){
   let details;try{details=validateVendorDetails(request.data?.details)}catch(e){throw new HttpsError('invalid-argument',e.message);}
   const prior=(await privateRoot.child('details').get()).val()||{};
   await privateRoot.child('details').set({...details,updatedAt:now,updatedBy:auth.uid,createdAt:prior.createdAt||now});
   await audit.set({operation:'vendorDetailsUpdated',actorUid:auth.uid,tenantId,at:now,fields:Object.keys(details)});
   return {ok:true,tenantId,detailsSaved:true};
 }
 if(action==='uploadFile'){
   const category=request.data?.category==='photo'?'photo':'attachment';
   let file;
   try{file=validateVendorFile(request.data||{});}catch(e){throw new HttpsError('invalid-argument',e.message);}
   if(category==='photo'&&!file.contentType.startsWith('image/'))
     throw new HttpsError('invalid-argument','Photos must be JPG, PNG or WebP');
   const existing=(await privateRoot.child('files').get()).val()||{};
   if(Object.keys(existing).length>=20)throw new HttpsError('resource-exhausted','Maximum 20 files per vendor');
   const id=randomUUID().replaceAll('-','');
   const objectPath=`cSupply/V3/vendorPrivate/${tenantId}/${id}/${file.fileName}`;
   const object=getStorage().bucket('csupply-fb75b.firebasestorage.app').file(objectPath);
   try{
     await object.save(file.binary,{resumable:false,validation:'crc32c',metadata:{
       contentType:file.contentType,cacheControl:'private, no-store',
       contentDisposition:`attachment; filename="${file.fileName}"`,
       metadata:{v3TenantId:tenantId,v3DocumentId:id,uploadedBy:auth.uid}
     }});
     await privateRoot.child('files/'+id).set({id,name:file.fileName,contentType:file.contentType,
       byteLength:file.byteLength,category,objectPath,createdAt:now,createdBy:auth.uid});
   }catch(e){
     try{await object.delete({ignoreNotFound:true});}catch{}
     throw new HttpsError('internal','Unable to store vendor file. Confirm private Storage access is enabled.');
   }
   await audit.set({operation:'vendorFileUploaded',actorUid:auth.uid,tenantId,fileId:id,category,at:now});
   return {ok:true,id,category};
 }
 if(action==='readFile'||action==='deleteFile'){
   const fileId=request.data?.fileId;
   if(typeof fileId!=='string'||!/^[a-f0-9]{32}$/.test(fileId))throw new HttpsError('invalid-argument','Invalid document ID');
   const fileRef=privateRoot.child('files/'+fileId);
   const metadata=(await fileRef.get()).val();
   if(!metadata||metadata.id!==fileId||metadata.objectPath?.startsWith(`cSupply/V3/vendorPrivate/${tenantId}/${fileId}/`)!==true)
     throw new HttpsError('not-found','Vendor document not found');
   const object=getStorage().bucket('csupply-fb75b.firebasestorage.app').file(metadata.objectPath);
   if(action==='readFile'){
     if(metadata.byteLength>VENDOR_MAX_FILE_BYTES)throw new HttpsError('failed-precondition','Document exceeds secure download limit');
     let data;try{[data]=await object.download()}catch(e){throw new HttpsError('unavailable','Vendor document is temporarily unavailable');}
     if(data.length!==metadata.byteLength)throw new HttpsError('data-loss','Document length mismatch');
     return {ok:true,name:metadata.name,contentType:metadata.contentType,
       base64:data.toString('base64'),byteLength:data.length,category:metadata.category};
   }
   try{await object.delete({ignoreNotFound:true});await fileRef.remove();}catch(e){throw new HttpsError('internal','Unable to remove vendor document');}
   await audit.set({operation:'vendorFileDeleted',actorUid:auth.uid,tenantId,fileId,at:now});
   return {ok:true,deleted:true,fileId};
 }
 throw new HttpsError('invalid-argument','Unsupported action');
});
