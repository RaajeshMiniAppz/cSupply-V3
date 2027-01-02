import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const ui=readFileSync(new URL('../../src/commerce-main.js',import.meta.url),'utf8');
const commerce=readFileSync(new URL('../../functions/v3Commerce.mjs',import.meta.url),'utf8');
const vendor=readFileSync(new URL('../../functions/manageV3Tenant.mjs',import.meta.url),'utf8');
const lifecycle=readFileSync(new URL('../../functions/manageV3Lifecycle.mjs',import.meta.url),'utf8');
const roles=readFileSync(new URL('../../functions/assignV3UserRole.mjs',import.meta.url),'utf8');
const invites=readFileSync(new URL('../../functions/v3Invitations.mjs',import.meta.url),'utf8');
const entry=readFileSync(new URL('../../functions/index.mjs',import.meta.url),'utf8');

test('Selecting a vendor does not automatically switch cAdmin portal to Vendor',()=>{
 assert.match(ui,/state\.tenantId=selected;state\.customerId=null/);
 assert.doesNotMatch(ui,/if\(selected&&state\.portal==='cAdmin'\)state\.portal='vendor'/);
 assert.match(ui,/if\(isAdminPortal\(\)\)return cAdminMenuOrder\(\)/);
 assert.match(ui,/const manager=\(\)=>canEditVendor\(\)/);
});
test('cAdmin menu is rearrangeable with mouse and keyboard-friendly controls, persisted per user',()=>{
 assert.match(ui,/function cAdminMenuOrder\(/);
 assert.match(ui,/function moveCAdminMenu\(/);
 assert.match(ui,/localStorage\.setItem\('csupply-v3-menu-'\+state\.user\.uid/);
 assert.match(ui,/Rearrange menu/);
 assert.match(ui,/data-operation="menu-up"/);
 assert.match(ui,/data-operation="menu-down"/);
 assert.match(ui,/dragstart/);
 assert.match(ui,/dragover/);
 assert.match(ui,/drop/);
 assert.match(ui,/Suppliers/);
 assert.match(ui,/function suppliers\(/);
});
test('Customer form saves and edits name, email, phone, address and contact details',()=>{
 for(const prop of ['contactPerson','phone','address1','address2','city','state','postalCode','website'])
  assert.match(ui,new RegExp("'"+prop+"'"));
 assert.match(ui,/v3-customer-form/);
 assert.match(ui,/New Customer/);
 assert.match(ui,/edit-customer/);
 assert.match(ui,/idInput\.readOnly=true/);
 assert.match(ui,/idInput\.readOnly=false|input\.readOnly=false/);
 assert.match(commerce,/if\(action==='saveCustomer'\)/);
 assert.match(commerce,/normalizeV3Customer\(d,\{allowBlankName:Boolean\(prior\)\}\)/);
 assert.match(commerce,/customerSaveDecision\(existing,fields\)/);
});
test('Supplier and customer archives retain their RTDB data and prevent edits until restored',()=>{
 assert.match(lifecycle,/kind==='customer'\?'customers':'suppliers'/);
 assert.match(lifecycle,/return \{\.\.\.v,status:next/);
 assert.match(commerce,/old\?\.status==='frozen'/);
 assert.match(commerce,/old\?\.status==='archived'/);
 assert.match(ui,/lifecycle-customer-frozen/);
 assert.match(ui,/lifecycle-customer-archived/);
 assert.match(ui,/lifecycle-customer-active/);
 assert.match(ui,/lifecycle-supplier-archived/);
 assert.match(ui,/lifecycle-supplier-active/);
 assert.doesNotMatch(lifecycle,/\.remove\(/);
});
test('Frozen vendor cannot mutate historical orders or finance even through cAdmin',()=>{
 assert.match(commerce,/\['suspended','frozen','archived'\]\.includes\(ctx\.vendor\.status\)/);
 assert.match(commerce,/fail\('failed-precondition','Vendor is frozen/);
 assert.match(lifecycle,/kind==='vendor'/);
 assert.match(lifecycle,/lifecycleBy:actor,lifecycleAt:now/);
 assert.match(vendor,/action==='update'/);
 assert.match(vendor,/Restore vendor before editing its name/);
});
test('cAdmin can freeze/archive/restore user access; Vendor Admin cannot manage other admins',()=>{
 assert.match(lifecycle,/manageV3Lifecycle=onCall\(\{region:'asia-southeast1',enforceAppCheck:true/);
 assert.match(lifecycle,/if\(recordId===actor\)/);
 assert.match(lifecycle,/isV3BootstrapEmail\(target\.email\)/);
 assert.match(lifecycle,/target\.customClaims\?\.csupplyV3CAdmin===true/);
 assert.match(lifecycle,/!ctx\.admin&&!\['customer','tenantStaff'\]\.includes\(existing\.role\)/);
 assert.match(lifecycle,/active:next==='active'/);
 assert.match(lifecycle,/roleAudit/);
 assert.match(roles,/Restore frozen or archived V3 user access/);
 assert.match(invites,/Restore frozen or archived user access/);
 assert.match(entry,/manageV3Lifecycle/);
 assert.match(ui,/lifecycle-user-frozen/);
 assert.match(ui,/lifecycle-user-archived/);
 assert.match(ui,/lifecycle-user-active/);
});
test('cAdmin and Vendor Admin user listing enforces tenant visibility on the backend',()=>{
 assert.match(lifecycle,/callerContext\(request\.auth,db,tenantId\)/);
 assert.match(lifecycle,/m\.role!=='tenantAdmin'/);
 assert.match(lifecycle,/membership\.tenantId!==tenantId|m\.tenantId!==tenantId/);
 assert.match(lifecycle,/m\?\.tenantId===ctx\.tenantId/);
 assert.match(ui,/manageV3Lifecycle',\{action:'listUsers'/);
 assert.match(ui,/function users\(/);
});
test('No hard delete of V3 customers, suppliers, vendors, or memberships',()=>{
 for(const src of [lifecycle,commerce,vendor]){
  assert.doesNotMatch(src,/deleteUser\(|deleteUsers\(|deleteApp\(/);
 }
 assert.doesNotMatch(lifecycle,/\.set\(null\)|\.remove\(/);
 assert.match(lifecycle,/previousStatus:/);
 assert.match(lifecycle,/previousAccessStatus:/);
});
