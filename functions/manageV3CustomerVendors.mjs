/** Trusted V3 global customer identity and multi-vendor linking. No legacy imports. */
import {onCall,HttpsError} from 'firebase-functions/v2/https';
import {initializeApp,getApps} from 'firebase-admin/app';
import {getDatabase} from 'firebase-admin/database';
import {randomUUID} from 'node:crypto';
import {normalizeV3Customer} from './v3-customer-record.mjs';
import {normalizeV3VendorIds,mergeV3CustomerVendorIds} from './v3-customer-vendor-policy.mjs';
if(!getApps().length)initializeApp();
const ROOT='Versions/Version3_0';
const ID=/^[A-Za-z0-9_-]{1,128}$/;
const fail=(code,message)=>{throw new HttpsError(code,message)};
const common=(r)=>({
 name:r.name,email:r.email,phone:r.phone,website:r.website,contactPerson:r.contactPerson,
 address1:r.address1,address2:r.address2,city:r.city,state:r.state,postalCode:r.postalCode
});
export const manageV3CustomerVendors=onCall({region:'asia-southeast1',enforceAppCheck:true,timeoutSeconds:90,memory:'512MiB'},async request=>{
 const actor=request.auth;
 if(!actor||actor.token.email_verified!==true||actor.token.csupplyV3CAdmin!==true)
   fail('permission-denied','Verified cAdmin required');
 const d=request.data||{},action=d.action,db=getDatabase(),now=Date.now();
 const traceId=typeof d.diagnosticId==='string'&&/^[a-f0-9]{8,16}$/.test(d.diagnosticId)?d.diagnosticId:'server';
 const reportError=(stage,error)=>{
  console.error('[V3 customer write failure]',{traceId,action,stage,code:error?.code||'unknown'});
 };
 if(action==='list'){
  const data=(await db.ref(ROOT+'/customerDirectory').limitToLast(300).get()).val()||{};
  return {customers:Object.fromEntries(Object.entries(data).map(([id,r])=>[id,{id,...common(r),status:r.status,
    vendorIds:Object.keys(r.vendorIds||{}),updatedAt:r.updatedAt}]))};
 }
 if(!['create','update','assign'].includes(action))fail('invalid-argument','Unsupported customer directory action');
 const id=d.customerId||(action==='create'?randomUUID().replaceAll('-',''):null);
 if(typeof id!=='string'||!ID.test(id))fail('invalid-argument','Invalid customer identifier');
 let vendors;try{vendors=normalizeV3VendorIds(d.vendorIds||[],{allowEmpty:action!=='assign'})}catch(e){fail('invalid-argument',e.message)}
 const details=action==='assign'?null:(()=>{try{return normalizeV3Customer(d.details,{allowBlankName:action==='update'})}catch(e){fail('invalid-argument',e.message)}})();
 const eventKey=db.ref(ROOT+'/roleAudit').push().key;
 // Admin SDK transactions may first invoke their handler with null before a
 // local RTDB cache is populated. Seed only from an explicitly read V3 snapshot;
 // RTDB server revision validation retries against the latest committed state.
 let initial;try{initial=(await db.ref(ROOT).get()).val()}catch(e){reportError('read-namespace',e);fail('unavailable','Customer service cannot read V3 data; error reference '+traceId)}
 if(!initial?.tenants&&vendors.length)fail('failed-precondition','V3 tenant namespace is unavailable');
 let failure=null,idempotent=false;
 let tx;try{tx=await db.ref(ROOT).transaction(current=>{
  idempotent=false;
  failure=null;
  const data=current??structuredClone(initial||{});
  // A global customer can exist before the first vendor is registered.
  if(!data.tenants&&vendors.length){failure='V3 vendor namespace is unavailable';return;}
  const directory=data.customerDirectory||{},prior=directory[id];
  if(action==='create'&&prior){
    const fieldsMatch=details&&Object.entries(common(details)).every(([field,value])=>(prior[field]||'')===value)
      &&prior.status===details.status;
    const linksMatch=vendors.every(tenantId=>prior.vendorIds?.[tenantId])&&
      Object.keys(prior.vendorIds||{}).length===vendors.length;
    if(fieldsMatch&&linksMatch){
      // Network retry after a committed create: return the existing identity
      // without producing a duplicate customer or duplicate audit event.
      idempotent=true;return data;
    }
    failure='Customer already exists with different details; open Edit Customer';return;
  }
  if(action==='update'&&!prior){failure='Choose an existing global customer';return;}
  if(prior&&['frozen','archived'].includes(prior.status)){failure='Restore global customer before editing';return;}
  const sourceTenantId=d.sourceTenantId;
  const legacy=action==='assign'&&!prior&&typeof sourceTenantId==='string'&&ID.test(sourceTenantId)?
    data.tenants?.[sourceTenantId]?.customers?.[id]:null;
  if(action==='assign'&&!prior&&!legacy){failure='Choose a global or existing vendor customer before assigning';return;}
  let mergedVendors;
  try{mergedVendors=new Set(mergeV3CustomerVendorIds({...prior?.vendorIds,...(legacy?{[sourceTenantId]:true}:{})},vendors));}
  catch(e){failure=e.message;return;}
  for(const tenantId of mergedVendors){
    const tenant=data.tenants?.[tenantId];
    if(!tenant||tenant.status!=='active'){failure='Vendor must exist and be active: '+tenantId;return;}
    const linked=tenant.customers?.[id];
    if(linked&&['frozen','archived'].includes(linked.status)){
      failure='A customer link is frozen/archived under '+tenantId+'; restore before changing shared details';return;
    }
    // Prevent linking an existing unrelated customer with the same ID.
    if(linked&&!prior&&tenantId!==sourceTenantId&&action==='assign'){failure='Customer ID already belongs to another vendor';return;}
    if(linked&&!prior&&action==='create'){failure='Customer ID already used by vendor';return;}
  }
  let imported=null;
  if(legacy){try{imported=normalizeV3Customer(legacy)}catch{failure='Existing vendor customer details are invalid';return;}}
  const recordDetails=details||prior||imported;
  if(!recordDetails){failure='Customer details missing';return;}
  const merged={...prior,...common(recordDetails),name:details?.name||prior?.name||imported?.name,id,status:details?.status||prior?.status||'active',
    vendorIds:Object.fromEntries([...mergedVendors].map(v=>[v,true])),
    createdAt:prior?.createdAt||now,createdBy:prior?.createdBy||actor.uid,updatedAt:now,updatedBy:actor.uid};
  data.customerDirectory??={};data.customerDirectory[id]=merged;
  for(const tenantId of mergedVendors){
    const tenant=data.tenants[tenantId],old=tenant.customers?.[id];
    tenant.customers??={};
    tenant.customers[id]={...old,...common(merged),id,
      status:details?.status||old?.status||merged.status,globalCustomerId:id,
      createdAt:old?.createdAt||now,createdBy:old?.createdBy||actor.uid,
      updatedAt:now,updatedBy:actor.uid,
      assignedAt:old?.assignedAt||now,assignedBy:old?.assignedBy||actor.uid};
  }
  // This directory row is an identity link, not a shared price/ledger or role grant.
  data.roleAudit??={};
  data.roleAudit[eventKey]={operation:action==='create'?'createGlobalCustomer':action==='update'?'updateGlobalCustomer':'assignCustomerVendors',
    actorUid:actor.uid,customerId:id,tenantIds:[...mergedVendors],at:now};
  return data;
 },undefined,false)}catch(e){
  reportError('commit-v3-customer',e);
  fail('unavailable','Customer save could not be committed. Error reference '+traceId);
 }
 if(!tx.committed){
  console.warn('[V3 customer validation failure]',{traceId,action,stage:'validation',reason:failure||'not-committed'});
  fail('failed-precondition',(failure||'Customer links were not saved')+' [reference '+traceId+']');
 }
 return {ok:true,customerId:id,vendorIds:Object.keys(tx.snapshot.val()?.customerDirectory?.[id]?.vendorIds||{}),operation:action,idempotent};
});
