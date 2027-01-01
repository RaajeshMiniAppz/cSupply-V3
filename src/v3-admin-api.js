import {getDatabase,ref,get} from 'firebase/database';
import {getFunctions,httpsCallable} from 'firebase/functions';
import {auth} from './v3-auth.js';
import {v3Path} from './config.js';
import {isV3SuperAdmin} from './super-admin.js';

const COLLECTIONS=Object.freeze({vendors:'tenants',users:'profiles',approvals:'approvals',finance:'financeSummary',audit:'roleAudit',settings:'settings'});
export function adminCollectionPath(key){if(!Object.hasOwn(COLLECTIONS,key))throw Error('Unsupported admin collection');return v3Path(COLLECTIONS[key]);}
export function canManageV3(access){return isV3SuperAdmin(access)&&access.user?.uid===auth.currentUser?.uid;}
// Reading a database collection is authorized again by server-side RTDB rules.
export async function readV3AdminData(access){
 if(!canManageV3(access))throw Error('Verified Super Admin access required');
 await auth.currentUser.getIdToken(true);
 const db=getDatabase(auth.app);
 const result={};
 for(const key of Object.keys(COLLECTIONS)){
   const snap=await get(ref(db,adminCollectionPath(key)));
   result[key]=snap.exists()?snap.val():{};
 }
 return result;
}
async function callAuthorized(access,name,payload){
 if(!canManageV3(access))throw Error('Verified Super Admin access required');
 await auth.currentUser.getIdToken(true);
 const fn=httpsCallable(getFunctions(auth.app,'asia-southeast1'),name);
 const response=await fn(payload);
 return response.data;
}
export function assignV3Role(access,{uid,tenantId,role}){
 if(!/^[a-zA-Z0-9_-]{1,128}$/.test(uid||'')||!/^[a-zA-Z0-9_-]{1,96}$/.test(tenantId||'')||!['customer','tenantStaff','tenantAdmin'].includes(role))throw Error('Invalid role assignment');
 return callAuthorized(access,'assignV3UserRole',{uid,tenantId,role});
}
export function upsertV3Vendor(access,{tenantId,name}){
 if(!/^[a-zA-Z0-9_-]{1,96}$/.test(tenantId||'')||typeof name!=='string'||name.trim().length<2||name.trim().length>120)throw Error('Invalid vendor');
 return callAuthorized(access,'manageV3Tenant',{action:'create',tenantId,name:name.trim()});
}
export const V3_DEMO_DATASET_ID='v3-demo-20270101';
export async function manageV3DemoDataset(access,action){
 if(!['status','seed','delete'].includes(action))throw new Error('Unsupported demo-data action');
 return callAuthorized(access,'manageV3DemoData',{
   action,...(action==='status'?{}:{confirm:V3_DEMO_DATASET_ID})
 });
}
export function setV3VendorStatus(access,{tenantId,status}){
 if(!/^[a-zA-Z0-9_-]{1,96}$/.test(tenantId||'')||!['active','suspended'].includes(status))throw Error('Invalid vendor status');
 return callAuthorized(access,'manageV3Tenant',{action:'status',tenantId,status});
}
