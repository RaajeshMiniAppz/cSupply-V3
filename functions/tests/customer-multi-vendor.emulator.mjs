/**
 * Actual V3 multi-vendor customer callable against disposable local RTDB Emulator.
 * Synthetic data only; refuses to run if the emulator is absent.
 */
import assert from 'node:assert/strict';
import {initializeApp,deleteApp} from 'firebase-admin/app';
import {getDatabase} from 'firebase-admin/database';
const project='demo-csupply-v3-customer-qa';
if(!process.env.FIREBASE_DATABASE_EMULATOR_HOST||process.env.GCLOUD_PROJECT!==project)
 throw Error('Disposable Firebase RTDB Emulator is required');
const app=initializeApp({projectId:project,databaseURL:'https://'+project+'-default-rtdb.firebaseio.com'});
const db=getDatabase(app),ROOT='Versions/Version3_0';
await db.ref(ROOT).set({tenants:{
 V1:{name:'Test Medical Supplier One',status:'active',customers:{},ledger:{orders:{oldOrder:{id:'oldOrder',customerId:'C-EXISTING',total:100}}}},
 V2:{name:'Test Medical Supplier Two',status:'active',customers:{},ledger:{orders:{}}},
 V3:{name:'Frozen vendor',status:'frozen',customers:{}}
}});
const {manageV3CustomerVendors}=await import('../manageV3CustomerVendors.mjs');
const {v3Commerce}=await import('../v3Commerce.mjs');
const admin={uid:'qa-cadmin',token:{email_verified:true,csupplyV3CAdmin:true,email:'qa@example.invalid'}};
const other={uid:'qa-regular',token:{email_verified:true,email:'staff@example.invalid'}};
const call=(auth,action,data={})=>manageV3CustomerVendors.run({auth,data:{action,...data}});
// New Customer requires only a name. No vendor assignment or contact fields
// are required at creation; edit/assign operations may follow later.
const nameOnly=await call(admin,'create',{customerId:'C-NAME-ONLY',details:{name:'Name Only Customer'},vendorIds:[]});
assert.equal(nameOnly.ok,true);
assert.deepEqual(nameOnly.vendorIds,[]);
const nameSnap=(await db.ref(ROOT+'/customerDirectory/C-NAME-ONLY').get()).val();
assert.equal(nameSnap.name,'Name Only Customer');
assert.equal(nameSnap.email,'');
assert.equal((await db.ref(ROOT+'/tenants/V1/customers/C-NAME-ONLY').get()).exists(),false);
const addVendor=await call(admin,'update',{customerId:'C-NAME-ONLY',details:{name:'Name Only Customer',phone:'+919876543210'},vendorIds:['V2']});
assert.deepEqual(addVendor.vendorIds,['V2']);
assert.equal((await db.ref(ROOT+'/tenants/V2/customers/C-NAME-ONLY/phone').get()).val(),'+919876543210');
const editWithoutName=await call(admin,'update',{customerId:'C-NAME-ONLY',vendorIds:[],
 details:{name:'',email:'accounts@example.com',city:'Chennai',phone:''}});
assert.equal(editWithoutName.ok,true);
assert.equal((await db.ref(ROOT+'/customerDirectory/C-NAME-ONLY/name').get()).val(),'Name Only Customer');
assert.equal((await db.ref(ROOT+'/customerDirectory/C-NAME-ONLY/email').get()).val(),'accounts@example.com');
assert.equal((await db.ref(ROOT+'/tenants/V2/customers/C-NAME-ONLY/name').get()).val(),'Name Only Customer');
assert.equal((await db.ref(ROOT+'/tenants/V2/customers/C-NAME-ONLY/phone').get()).val(),'');

const details={name:'Alpha Hospital Pvt Ltd',email:'finance@alpha.example',phone:'+919876543210',status:'active',city:'Chennai'};
let result=await call(admin,'create',{customerId:'C-EXISTING',details,vendorIds:['V1']});
assert.equal(result.ok,true);
let one=(await db.ref(ROOT+'/tenants/V1/customers/C-EXISTING').get()).val();
assert.equal(one.name,details.name);
assert.equal(one.globalCustomerId,'C-EXISTING');
let historical=(await db.ref(ROOT+'/tenants/V1/ledger/orders/oldOrder').get()).val();
assert.equal(historical.total,100,'Existing historical order must be retained');
const firstAt=one.createdAt;
const retry=await call(admin,'create',{customerId:'C-EXISTING',details,vendorIds:['V1']});
assert.equal(retry.ok,true);
assert.equal(retry.idempotent,true,'same customer request should recover from a network retry');
await assert.rejects(call(admin,'create',{customerId:'C-EXISTING',details:{...details,name:'Conflicting customer'},vendorIds:['V2']}),/already exists|Customer already/);
result=await call(admin,'assign',{customerId:'C-EXISTING',vendorIds:['V2']});
assert.equal(result.ok,true);
assert.deepEqual(result.vendorIds.sort(),['V1','V2']);
const two=(await db.ref(ROOT+'/tenants/V2/customers/C-EXISTING').get()).val();
assert.equal(two.name,details.name);
assert.equal(two.globalCustomerId,'C-EXISTING');
assert.equal((await db.ref(ROOT+'/tenants/V1/customers/C-EXISTING/createdAt').get()).val(),firstAt);
result=await call(admin,'update',{customerId:'C-EXISTING',vendorIds:['V1','V2'],
 details:{...details,name:'Alpha Hospital Updated',contactPerson:'Accounts Team'}});
assert.equal(result.ok,true);
assert.equal((await db.ref(ROOT+'/tenants/V1/customers/C-EXISTING/name').get()).val(),'Alpha Hospital Updated');
assert.equal((await db.ref(ROOT+'/tenants/V2/customers/C-EXISTING/name').get()).val(),'Alpha Hospital Updated');
assert.equal((await db.ref(ROOT+'/tenants/V1/ledger/orders/oldOrder').get()).val()?.total,100);
await assert.rejects(call(other,'list'),/Verified cAdmin required/);
await assert.rejects(call(admin,'create',{customerId:'X',details,vendorIds:['V3']}),/Vendor must exist and be active/);
await assert.rejects(call(admin,'assign',{customerId:'C-EXISTING',vendorIds:['V2','V2']}),/distinct/);
await db.ref(ROOT+'/tenants/V2/customers/C-EXISTING/status').set('frozen');
await assert.rejects(call(admin,'update',{customerId:'C-EXISTING',vendorIds:['V1','V2'],details}),/frozen|archived/);
assert.equal((await db.ref(ROOT+'/tenants/V1/customers/C-EXISTING/name').get()).val(),'Alpha Hospital Updated');
await db.ref(ROOT+'/tenants/V2/customers/C-EXISTING/status').set('active');
await db.ref(ROOT+'/memberships/user-customer').set({active:true,role:'customer',tenantId:'V1',customerId:'C-EXISTING'});
const usr={uid:'user-customer',token:{email_verified:true,email:'customer@example.invalid'}};
const vendors=await v3Commerce.run({auth:usr,data:{action:'listMyCustomerVendors'}});
assert.deepEqual(Object.keys(vendors.vendors).sort(),['V1','V2']);
const workspace=await v3Commerce.run({auth:usr,data:{action:'getWorkspace',tenantId:'V2'}});
assert.equal(workspace.customerId,'C-EXISTING');
await assert.rejects(v3Commerce.run({auth:usr,data:{action:'getWorkspace',tenantId:'V3'}}),/Customer is not assigned/);
const audit=(await db.ref(ROOT+'/roleAudit').get()).val();
assert.equal(Object.values(audit).filter(x=>x.operation==='createGlobalCustomer').length,2); // name-only + assigned customer
assert.equal(Object.values(audit).filter(x=>x.operation==='assignCustomerVendors').length,1);
await deleteApp(app);
console.log('PASS multi-vendor customer: create, assign, update, historical preservation, denied cross-role, frozen blocking, linked customer account access.');
