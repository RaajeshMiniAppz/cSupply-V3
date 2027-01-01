import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const ui=readFileSync(new URL('../../src/commerce-main.js',import.meta.url),'utf8');
const server=readFileSync(new URL('../../functions/v3Commerce.mjs',import.meta.url),'utf8');
test('cAdmin top margin has vendor and customer selectors and a return control',()=>{
 assert.match(ui,/id="v3-top-vendor"/);
 assert.match(ui,/id="v3-top-customer"/);
 assert.match(ui,/back-to-admin/);
 assert.match(ui,/customerChoices/);
});
test('vendor changes clear customer selection and reload scoped workspace',()=>{
 assert.match(ui,/state\.tenantId=e\.target\.value\|\|null;state\.customerId=null/);
 assert.match(ui,/state\.customerId=selected/);
 assert.match(ui,/getCustomerPreview/);
});
test('customer perspective is read-only and cannot impersonate a customer',()=>{
 assert.match(ui,/Customer view is read-only/);
 assert.match(ui,/no customer impersonation/);
 assert.match(ui,/isCustomerPreview\(\)\)return catalog\(\)/);
 assert.match(server,/action==='getCustomerPreview'&&!ctx\.admin/);
});
test('customer preview is server-scoped to chosen vendor and registered customer',()=>{
 assert.match(server,/const customerId=action==='getCustomerPreview'\?safeId\(d\.customerId\):ctx\.customerId/);
 assert.match(server,/if\(!customer\.exists\(\)\)fail\('not-found'/);
 assert.match(server,/v\.customerId===customerId/);
 assert.match(server,/preview:action==='getCustomerPreview'/);
});
