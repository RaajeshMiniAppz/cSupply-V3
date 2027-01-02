import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {normalizeV3VendorIds,mergeV3CustomerVendorIds} from '../../functions/v3-customer-vendor-policy.mjs';
const server=readFileSync(new URL('../../functions/manageV3CustomerVendors.mjs',import.meta.url),'utf8');
const commerce=readFileSync(new URL('../../functions/v3Commerce.mjs',import.meta.url),'utf8');
const ui=readFileSync(new URL('../../src/commerce-main.js',import.meta.url),'utf8');
const index=readFileSync(new URL('../../functions/index.mjs',import.meta.url),'utf8');
test('V3 allows 1 to 30 unique vendor assignments and keeps existing assignments',()=>{
 assert.deepEqual(normalizeV3VendorIds(['V-1','V-2']),['V-1','V-2']);
 assert.deepEqual(mergeV3CustomerVendorIds({'V-1':true},['V-2']),['V-1','V-2']);
 assert.throws(()=>normalizeV3VendorIds([]),/Select 1/);
 assert.throws(()=>normalizeV3VendorIds(['V-1','V-1']),/distinct/);
 assert.throws(()=>normalizeV3VendorIds(['bad/vendor']),/distinct/);
 assert.throws(()=>normalizeV3VendorIds(Array.from({length:31},(_,i)=>'V-'+i)),/30/);
});
test('name-only customer may be created without vendor assignment and linked later',()=>{
 assert.deepEqual(normalizeV3VendorIds([],{allowEmpty:true}),[]);
 assert.deepEqual(mergeV3CustomerVendorIds({},[]),[]);
 assert.deepEqual(mergeV3CustomerVendorIds({},['V-1']),['V-1']);
 assert.match(server,/allowEmpty:action!=='assign'/);
 assert.match(ui,/Only the customer name is needed/);
 assert.match(ui,/fields\+\(editing\?multiVendor:''\)/);
 assert.match(ui,/const vendorIds=editing\?/);
 assert.match(ui,/You can now edit details and assign vendors/);
});
test('only verified cAdmin can create and assign customers across vendors',()=>{
 assert.match(server,/csupplyV3CAdmin!==true/);
 assert.match(server,/email_verified!==true/);
 assert.match(server,/enforceAppCheck:true/);
 assert.match(server,/customerDirectory/);
 assert.match(server,/vendorIds:Object\.fromEntries/);
 assert.match(server,/tenant\.status!=='active'/);
 assert.match(server,/roleAudit/);
 assert.match(server,/transaction\(current=>/);
 assert.match(server,/globalCustomerId:id/);
 assert.match(index,/manageV3CustomerVendors/);
});
test('two customer tabs are visible and customer may be assigned to multiple vendors',()=>{
 assert.match(ui,/New Customer<\/button>/);
 assert.match(ui,/Edit Customer<\/button>/);
 assert.match(ui,/v3-customer-tabs/);
 assert.match(ui,/name="vendorIds"/);
 assert.match(ui,/manageV3CustomerVendors/);
 assert.match(ui,/customerTab==='edit'/);
 assert.match(ui,/customer-tab-new/);
 assert.match(ui,/customer-tab-edit/);
 assert.match(ui,/v3-global-customer-select/);
});
test('customer portal can select linked vendors but cannot see another vendor by guessing ID',()=>{
 assert.match(ui,/v3-customer-vendor/);
 assert.match(ui,/listMyCustomerVendors/);
 assert.match(commerce,/action==='listMyCustomerVendors'/);
 assert.match(commerce,/directory\?\.vendorIds\?\.\[membership\.tenantId\]/);
 assert.match(commerce,/directory\.vendorIds\[tenantId\]/);
 assert.match(commerce,/linked\.globalCustomerId!==membership\.customerId/);
});
test('no hard deletes or cross-vendor copy of pricing, orders or invoices',()=>{
 assert.doesNotMatch(server,/\.remove\(|deleteUser\(/);
 assert.doesNotMatch(server,/tenant\.ledger\s*=|tenant\.customerPricing\s*=/);
 assert.match(server,/tenant\.customers\[id\]/);
 assert.match(server,/sourceTenantId/);
 assert.match(server,/Customer ID already used by vendor/);
});
