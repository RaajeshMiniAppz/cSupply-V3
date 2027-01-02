import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const ui=readFileSync(new URL('../../src/commerce-main.js',import.meta.url),'utf8');
const commerce=readFileSync(new URL('../../functions/v3Commerce.mjs',import.meta.url),'utf8');
const roles=readFileSync(new URL('../../functions/assignV3UserRole.mjs',import.meta.url),'utf8');
const vendors=readFileSync(new URL('../../functions/manageV3Tenant.mjs',import.meta.url),'utf8');
const demo=readFileSync(new URL('../../functions/manageV3DemoData.mjs',import.meta.url),'utf8');

for(const page of ['home','vendors','users','approvals','audit','orders','catalog','suppliers','customers','pricing','documents','payments','reports','settings','profile']){
 test('cAdmin page is routed: '+page,()=>{
  assert.match(ui,new RegExp("(?:case '"+page+"'|\\['"+page+"',)"));
  assert.match(ui,new RegExp('function '+page+'\\('));
 });
}
test('cAdmin platform workspace returns authenticated aggregate finance, approvals and audit',()=>{
 assert.match(commerce,/action==='getAdminWorkspace'/);
 assert.match(commerce,/!cAdmin\(request\.auth\)/);
 assert.match(commerce,/platform=\{vendors:/);
 assert.match(commerce,/issuedPIs:/);
 assert.match(commerce,/draftInvoices:/);
 assert.match(commerce,/outstanding:/);
 assert.match(commerce,/source:'commerce'/);
 assert.match(ui,/platformSummary\(\)/);
 assert.match(ui,/platformListing\('orders'/);
 assert.match(ui,/platformListing\('invoices'/);
 assert.match(ui,/Export audit CSV/);
});
test('V3 financial authority remains tenant verified even for delegated view selection',()=>{
 assert.match(commerce,/membership\.tenantId!==tenantId/);
 assert.match(ui,/Object\.hasOwn\(state\.tenantChoices,el\.dataset\.id\)/);
 assert.match(ui,/Select a vendor first/);
 assert.doesNotMatch(ui,/set\(ref\(db,[\s\S]{0,60}\/tenants/);
});
test('cAdmin vendor-context operations are available from cAdmin portal and require selection',()=>{
 assert.match(ui,/const canEditVendor=/);
 assert.match(ui,/const manager=\(\)=>canEditVendor\(\)/);
 assert.match(ui,/canEditVendor\(\)\?form\('v3-product-form'/);
 assert.match(ui,/canManage\?form\('v3-supplier-form',supplierForm/);
 assert.match(ui,/form\('v3-customer-form',fields\+\(editing\?multiVendor:''\)/);
 assert.match(ui,/manager\(\)\?form\('v3-pricing-form'/);
});
test('role assignment persists authorized same-vendor customer ID and verifies customer is active',()=>{
 assert.match(roles,/const \{uid,tenantId,role,customerId\}/);
 assert.match(roles,/assignedCustomerId=customerId/);
 assert.match(roles,/customers\/\$\{customerId\}/);
 assert.match(roles,/customer\.status!=='active'/);
 assert.match(roles,/customerId:assignedCustomerId/);
 assert.match(roles,/target\.customClaims\?\.csupplyV3CAdmin===true/);
 assert.match(roles,/target\.emailVerified/);
 assert.match(ui,/Select an existing customer from this vendor/);
 assert.match(ui,/role:d\.role,customerId:/);
});
test('roles, vendor management and demo tools stay in V3-only trusted callables',()=>{
 for(const fn of [roles,vendors,demo])assert.match(fn,/Versions\/Version3_0/);
 for(const fn of [roles,vendors,demo])assert.match(fn,/enforceAppCheck:true/);
 assert.match(demo,/validateDemoMarker\(current\)/);
 assert.match(ui,/data-route="users"/);
 assert.match(ui,/demo-delete/);
});
test('orders, PIs, invoices, payments and suppliers have real backend actions',()=>{
 for(const action of ['saveSupplier','saveProduct','saveCustomer','savePricing','placeOrder','acceptOrder','draftPI','issuePI','approvePI','draftInvoice','issueInvoice','reconcilePayment'])
  assert.ok(commerce.includes("action==='"+action+"'"),action);
 assert.match(commerce,/subtotal:fromPaise\(subtotal\),tax:fromPaise\(taxes\)/);
 assert.match(commerce,/bankReference already reconciled|Bank reference already reconciled/);
 assert.match(commerce,/invoice\.status|i\.status/);
});
test('audit events and role changes preserve actor attribution',()=>{
 assert.match(roles,/actorUid:caller\.uid/);
 assert.match(vendors,/actorUid:auth\.uid/);
 assert.match(commerce,/actorUid:ctx\.uid/);
 assert.match(ui,/Export report CSV/);
});
test('vendors page has legal details action and private storage',()=>{
 assert.match(ui,/function vendorDetailsPanel\(/);
 assert.match(ui,/Vendor details/);
 assert.match(vendors,/vendorPrivate/);
 assert.match(vendors,/getStorage\(\)/);
});
