/**
 * Real V3 support callable against isolated synthetic RTDB Emulator.
 * No production access; no external Firebase Auth or Storage calls.
 */
import assert from 'node:assert/strict';
import {initializeApp,deleteApp} from 'firebase-admin/app';
import {getDatabase} from 'firebase-admin/database';
const project='demo-csupply-v3-customer-qa';
if(!process.env.FIREBASE_DATABASE_EMULATOR_HOST||process.env.GCLOUD_PROJECT!==project)
 throw Error('Support tests require disposable Firebase RTDB Emulator');
const app=initializeApp({projectId:project,databaseURL:'https://'+project+'-default-rtdb.firebaseio.com'});
const db=getDatabase(app),ROOT='Versions/Version3_0';
await db.ref(ROOT).set({tenants:{vendor_1:{name:'QA Vendor',status:'active'}},memberships:{
 'qa-user':{tenantId:'vendor_1',role:'tenantStaff',active:true},
 'qa-user-other':{tenantId:'vendor_1',role:'customer',active:true,customerId:'C1'}}});
const {manageV3Support}=await import('../manageV3Support.mjs');
const admin={uid:'qa-cadmin',token:{email_verified:true,csupplyV3CAdmin:true,name:'QA Admin',email:'admin@example.invalid'}};
const reporter={uid:'qa-user',token:{email_verified:true,name:'QA Staff',email:'staff@example.invalid'}};
const other={uid:'qa-user-other',token:{email_verified:true,name:'QA Other',email:'other@example.invalid'}};
const call=(auth,action,data={})=>manageV3Support.run({auth,data:{action,...data}});
const created=await call(reporter,'create',{description:'The customer Save button is not working',page:'/v3/customers?access_token=SECRET'});
assert.equal(created.status,'open');
assert.match(created.id,/^[a-f0-9]{32}$/);
const row=(await db.ref(ROOT+'/supportTasks/'+created.id).get()).val();
assert.equal(row.page,'/v3/customers');
assert.equal(row.reporterUid,'qa-user');
assert.equal(row.reporterName,'QA Staff');
assert.equal(row.reporterRole,'tenantStaff');
const mine=await call(reporter,'list');
assert.equal(mine.items.length,1);
assert.equal(mine.items[0].description,'The customer Save button is not working');
assert.deepEqual(mine.items[0].attachments,[]);
assert.equal((await call(other,'list')).items.length,0,'Other user cannot see report');
await assert.rejects(call(null,'create',{description:'Unauthorized'}),/Sign in/);
await assert.rejects(call(other,'complete',{id:created.id}),/only access your own/);
await assert.rejects(call(reporter,'complete',{id:created.id}),/Only cAdmin/);
await assert.rejects(call(other,'download',{id:created.id,fileId:'a'.repeat(32)}),/only access your own/);
await assert.rejects(call(reporter,'upload',{id:created.id,name:'malware.exe',contentType:'application/octet-stream',byteLength:3,base64:'YWJj'}),/Unsupported attachment type/);
const adminItems=await call(admin,'list');
assert.equal(adminItems.items.length,1);
assert.equal(adminItems.items[0].reporterRole,'tenantStaff');
const done=await call(admin,'complete',{id:created.id});
assert.equal(done.status,'closed');
const after=await call(reporter,'list');
assert.equal(after.items[0].status,'closed');
assert.equal(after.items[0].closedByName,'QA Admin');
await assert.rejects(call(reporter,'upload',{id:created.id,name:'a.pdf',contentType:'application/pdf',byteLength:5,base64:'JVBERi0='}),/Reopen the task/);
const restored=await call(admin,'reopen',{id:created.id});
assert.equal(restored.status,'open');
const history=(await db.ref(ROOT+'/supportTasks/'+created.id+'/history').get()).val();
assert.equal(Object.values(history).length,2);
const again=await call(admin,'complete',{id:created.id});
assert.equal(again.status,'closed');
await deleteApp(app);
console.log('PASS V3 Support emulator: create, owner isolation, cAdmin checklist completion, closed persistence, reopen, audit, invalid upload and denied guest.');
