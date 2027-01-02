/**
 * End-to-end, local RTDB Emulator test for the actual V3 Commerce callable's
 * .run handler. NEVER allow this script to reach production.
 */
import assert from 'node:assert/strict';
import {initializeApp,deleteApp} from 'firebase-admin/app';
import {getDatabase} from 'firebase-admin/database';
const project='demo-csupply-v3-customer-qa';
if(!process.env.FIREBASE_DATABASE_EMULATOR_HOST)throw Error('No RTDB emulator: refusing to run');
if(process.env.GCLOUD_PROJECT&&process.env.GCLOUD_PROJECT!==project)
 throw Error('Wrong Firebase project for emulator tests');
const app=initializeApp({projectId:project,databaseURL:'https://'+project+'-default-rtdb.firebaseio.com'});
const db=getDatabase(app);
const root='Versions/Version3_0';
await db.ref(root).set({tenants:{
 'V-QA':{name:'QA Vendor',status:'active',customers:{},catalog:{}},
 'V-OTHER':{name:'Other QA Vendor',status:'active',customers:{}}
}});
assert.equal((await db.ref(root+'/tenants/V-QA').get()).val()?.status,'active','QA vendor must exist and be active before callable tests');
const {v3Commerce}=await import('../v3Commerce.mjs');
assert.equal(typeof v3Commerce.run,'function','2nd-gen callable exposes direct unit test runner');
const admin={uid:'qa-cadmin',token:{email_verified:true,csupplyV3CAdmin:true,email:'qa-cadmin@example.invalid'}};
const vendor={uid:'qa-vendor',token:{email_verified:true,email:'qa-vendor@example.invalid'}};
const customer={uid:'qa-customer',token:{email_verified:true,email:'qa-customer@example.invalid'}};
const call=(who,tenantId,input)=>v3Commerce.run({auth:who,data:{tenantId,action:'saveCustomer',...input}});
const created=await call(admin,'V-QA',{id:'QA-CUSTOMER',name:'Example QA Customer',email:'QA@EXAMPLE.COM',status:'active',city:'Chennai'});
assert.equal(created.ok,true);
assert.equal(created.id,'QA-CUSTOMER');
let snap=(await db.ref(root+'/tenants/V-QA').get()).val();
assert.equal(snap.customers['QA-CUSTOMER'].email,'qa@example.com');
assert.equal(snap.customers['QA-CUSTOMER'].city,'Chennai');
assert.equal(Object.values(snap.activity||{}).filter(e=>e.operation==='createCustomer').length,1);
const createdAt=snap.customers['QA-CUSTOMER'].createdAt;
await call(admin,'V-QA',{id:'QA-CUSTOMER',name:'QA Customer Renamed',status:'active',address1:'1 QA Lane'});
snap=(await db.ref(root+'/tenants/V-QA').get()).val();
assert.equal(snap.customers['QA-CUSTOMER'].createdAt,createdAt);
assert.equal(snap.customers['QA-CUSTOMER'].name,'QA Customer Renamed');
assert.equal(snap.customers['QA-CUSTOMER'].address1,'1 QA Lane');
assert.equal(Object.values(snap.activity||{}).filter(e=>e.operation==='editCustomer').length,1);
const blankNameEdit=await call(admin,'V-QA',{id:'QA-CUSTOMER',name:'',status:'active',
 phone:'+91 98888 77777',address1:'',city:'Bengaluru',email:''});
assert.equal(blankNameEdit.ok,true,'Editing with blank name should save');
snap=(await db.ref(root+'/tenants/V-QA').get()).val();
assert.equal(snap.customers['QA-CUSTOMER'].name,'QA Customer Renamed','Blank edit name must preserve existing name');
assert.equal(snap.customers['QA-CUSTOMER'].phone,'+91 98888 77777');
assert.equal(snap.customers['QA-CUSTOMER'].email,'','Optional field may be cleared');
assert.equal(snap.customers['QA-CUSTOMER'].city,'Bengaluru');
assert.equal(snap.customers['QA-CUSTOMER'].address1,'','Optional address may be cleared');
await assert.rejects(call(admin,'V-QA',{id:'BAD',name:'QA',website:'http://insecure.example',status:'active'}),/HTTPS/);
await db.ref(root+'/tenants/V-QA/customers/QA-CUSTOMER/status').set('frozen');
await assert.rejects(call(admin,'V-QA',{id:'QA-CUSTOMER',name:'Modified despite freeze'}),/frozen|archived/);
snap=(await db.ref(root+'/tenants/V-QA').get()).val();
assert.equal(snap.customers['QA-CUSTOMER'].name,'QA Customer Renamed','freeze must preserve records');
await db.ref(root+'/memberships/qa-vendor').set({tenantId:'V-QA',role:'tenantAdmin',active:true});
await db.ref(root+'/memberships/qa-customer').set({tenantId:'V-QA',role:'customer',active:true,customerId:'QA-CUSTOMER'});
await assert.rejects(call(vendor,'V-OTHER',{name:'Cross Vendor Customer'}),/Not authorized for this vendor|Cross-vendor access denied/);
await assert.rejects(call(customer,'V-QA',{name:'Customer Unauthorized'}),/Insufficient V3 role/);
await assert.rejects(call(null,'V-QA',{name:'Unauthenticated'}),/Sign in required/);
await db.ref(root+'/tenants/V-QA/status').set('archived');
await assert.rejects(call(admin,'V-QA',{name:'Vendor Archived'}),/Vendor is frozen|Vendor is not active/);
await deleteApp(app);
console.log('PASS V3 Customer callable against RTDB Emulator: create, edit, audit, invalid URL, freeze, tenant denial, customer denial, signed-out denial, archived vendor.');
