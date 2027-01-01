/** Firebase Functions v2 — deploy only after review, to existing csupply-fb75b. */
import {onCall,HttpsError} from 'firebase-functions/v2/https';
import {initializeApp,getApps} from 'firebase-admin/app';
import {getDatabase} from 'firebase-admin/database';
if(!getApps().length) initializeApp();
const ROOT='Versions/Version3_0';
export const manageV3Tenant=onCall({region:'asia-southeast1',enforceAppCheck:true},async request=>{
 const auth=request.auth;
 if(!auth||auth.token.email_verified!==true||auth.token.csupplyV3SuperAdmin!==true)
   throw new HttpsError('permission-denied','Verified V3 Super Admin required');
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
 if(action==='status'){
   if(!['active','suspended'].includes(status))throw new HttpsError('invalid-argument','Invalid status');
   const existing=await node.get();if(!existing.exists())throw new HttpsError('not-found','Vendor not found');
   await node.update({status,updatedAt:now,updatedBy:auth.uid});
   await audit.set({operation:'tenantStatus',actorUid:auth.uid,tenantId,status,at:now});
   return {ok:true,tenantId,status};
 }
 throw new HttpsError('invalid-argument','Unsupported action');
});
