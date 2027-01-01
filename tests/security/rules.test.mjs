import {before,after,test} from 'node:test';
import {readFileSync} from 'node:fs';
import {initializeTestEnvironment,assertFails,assertSucceeds} from '@firebase/rules-unit-testing';
import {get,set,ref} from 'firebase/database';
const ROOT='Versions/Version3_0';
let env;
const at=(db,p)=>ref(db,p);
const own=(uid,email)=>({uid,email,displayName:'Example User',phone:'',organization:'Sample Company',requestedVendor:'',accountIntent:'customer',status:'pending',createdAt:Date.now()});
before(async()=>{
 env=await initializeTestEnvironment({projectId:'demo-csupply-v3',database:{host:'127.0.0.1',port:9000,rules:readFileSync('firebase/candidate-rules.json','utf8')}});
 await env.withSecurityRulesDisabled(async context=>{
   const db=context.database();
   await set(at(db,'users/legacy'),{uid:'legacy',email:'legacy@example.test',role:'cAdmin',active:true});
   await set(at(db,ROOT+'/tenants/tenant-a'),{name:'Tenant A',catalog:{item:{name:'Helmet',price:100,active:true}}});
   await set(at(db,ROOT+'/tenants/tenant-b'),{name:'Tenant B',catalog:{item:{name:'Gloves',price:50,active:true}}});
   await set(at(db,ROOT+'/memberships/alice'),{active:true,role:'customer',tenantId:'tenant-a'});
 });
});
after(async()=>{if(env)await env.cleanup()});
test('anonymous users cannot read V3 profiles or tenant data',async()=>{
 const db=env.unauthenticatedContext().database();
 await assertFails(get(at(db,ROOT+'/profiles')));
 await assertFails(get(at(db,ROOT+'/tenants/tenant-a')));
});
test('newly authenticated user can create only own pending profile',async()=>{
 const db=env.authenticatedContext('newuser',{email:'newuser@example.test'}).database();
 await assertSucceeds(set(at(db,ROOT+'/profiles/newuser'),own('newuser','newuser@example.test')));
 await assertSucceeds(get(at(db,ROOT+'/profiles/newuser')));
 await assertFails(set(at(db,ROOT+'/profiles/newuser'),own('newuser','newuser@example.test')));
});
test('profile cannot forge admin role or another UID',async()=>{
 const db=env.authenticatedContext('bad',{email:'bad@example.test'}).database();
 await assertFails(set(at(db,ROOT+'/profiles/other'),own('other','bad@example.test')));
 await assertFails(set(at(db,ROOT+'/profiles/bad'),{...own('bad','bad@example.test'),role:'cAdmin'}));
});
test('users cannot self-assign membership or write finance data',async()=>{
 const db=env.authenticatedContext('alice',{email:'alice@example.test'}).database();
 await assertFails(set(at(db,ROOT+'/memberships/alice'),{active:true,role:'cAdmin',tenantId:'tenant-b'}));
 await assertFails(set(at(db,ROOT+'/financeSummary/total'),{amount:900000}));
});
test('tenant member can read assigned tenant but not another tenant',async()=>{
 const db=env.authenticatedContext('alice',{email:'alice@example.test'}).database();
 await assertSucceeds(get(at(db,ROOT+'/tenants/tenant-a/catalog')));
 await assertFails(get(at(db,ROOT+'/tenants/tenant-b/catalog')));
});
test('legacy super_admin has legacy access but no V3 access',async()=>{
 const db=env.authenticatedContext('legacy',{super_admin:true,email:'legacy@example.test',email_verified:true}).database();
 await assertSucceeds(get(at(db,'users/legacy')));
 await assertFails(get(at(db,ROOT+'/tenants/tenant-a')));
});
test('only verified V3 super admin claim grants V3 admin reads',async()=>{
 const verified=env.authenticatedContext('v3admin',{email:'v3admin@example.test',email_verified:true,csupplyV3CAdmin:true}).database();
 const unverified=env.authenticatedContext('imposter',{email:'imposter@example.test',email_verified:false,csupplyV3CAdmin:true}).database();
 await assertSucceeds(get(at(verified,ROOT+'/tenants')));
 await assertSucceeds(get(at(verified,ROOT+'/profiles')));
 await assertFails(get(at(unverified,ROOT+'/tenants')));
 const legacyV3=env.authenticatedContext('old-v3',{email_verified:true,csupplyV3SuperAdmin:true}).database();
 await assertFails(get(at(legacyV3,ROOT+'/tenants')));
});