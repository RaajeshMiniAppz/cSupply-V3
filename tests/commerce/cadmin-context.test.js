import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const ui=readFileSync(new URL('../../src/commerce-main.js',import.meta.url),'utf8');
const server=readFileSync(new URL('../../functions/v3Commerce.mjs',import.meta.url),'utf8');
test('cAdmin sees cAdmin, Vendor and Customer portals with vendor/customer selectors',()=>{
 assert.match(ui,/id="v3-top-portal"/);
 assert.match(ui,/id="v3-top-vendor"/);
 assert.match(ui,/id="v3-top-customer"/);
 assert.match(ui,/portalOptions=\(\)=>isAdmin\(\)\?\['cAdmin','vendor','customer'\]/);
});
test('Vendor Admin and Staff see Vendor and Customer portals only in their tenant',()=>{
 assert.match(ui,/vendorIdentity\(\)\?\['vendor','customer'\]/);
 assert.match(ui,/Assigned vendor/);
 assert.match(server,/membership\.tenantId!==tenantId/);
 assert.match(server,/\['tenantAdmin','tenantStaff'\]\.includes\(ctx\.role\)/);
});
test('vendor selection clears the previous customer and checks the selection',()=>{
 assert.match(ui,/Object\.hasOwn\(state\.tenantChoices,selected\)/);
 assert.match(ui,/state\.tenantId=selected;state\.customerId=null/);
 assert.match(ui,/Object\.hasOwn\(state\.customerChoices,selected\)/);
});
test('customer portal can create assisted orders and approve PIs',()=>{
 assert.match(ui,/Place order on behalf/);
 assert.match(ui,/Approve PI on behalf/);
 assert.match(ui,/onBehalfCustomerId:state\.customerId/);
 assert.match(server,/placedOnBehalf:true,doneBy/);
 assert.match(server,/approvedOnBehalf=true;pi\.doneBy=doneBy/);
});
test('assisted actions are attributed server-side to signed user and role without asking for reasons',()=>{
 assert.match(server,/getAuth\(\)\.getUser\(ctx\.uid\)/);
 assert.match(server,/uid:ctx\.uid,name:String\(actor\.displayName/);
 assert.match(server,/role:ctx\.role/);
 assert.match(ui,/Done by \$\{esc\(o\.doneBy\.name\)\}/);
 assert.match(ui,/Done by \$\{esc\(p\.doneBy\.name\)\}/);
 assert.doesNotMatch(server,/onBehalfReason/);
});
test('on-behalf PI and order identities are tenant validated and audited',()=>{
 assert.match(server,/if\(!customer\.exists\(\)\)fail\('not-found'/);
 assert.match(server,/v\.customers\?\.\[customerId\]\?\.status!=='active'/);
 assert.match(server,/approvePIOnBehalf/);
 assert.match(server,/placeOrderOnBehalf/);
 assert.match(server,/pi\.customerId!==customerId/);
 assert.match(server,/ctx\.vendor\.status!=='active'/);
});
