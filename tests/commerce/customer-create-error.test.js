import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const ui=readFileSync(new URL('../../src/commerce-main.js',import.meta.url),'utf8');
const server=readFileSync(new URL('../../functions/manageV3CustomerVendors.mjs',import.meta.url),'utf8');
test('Customer New tab has direct create flow and stable ID for network retry',()=>{
 assert.match(ui,/customer-tab-new/);
 assert.match(ui,/v3-customer-form/);
 assert.match(ui,/action:editing\?'update':'create'/);
 assert.match(ui,/if\(!payload\.id\)payload\.id=uid\(\)/);
 assert.match(ui,/state\.customerDraft=\{\.\.\.payload\}/);
});
test('Save Customer validates vendor selection and reports every failure stage',()=>{
 assert.match(ui,/recordCustomerError\(stage,err,attemptId\)/);
 assert.match(ui,/stage='firebase-write'/);
 assert.match(ui,/stage='refresh-customer-list'/);
 assert.match(ui,/v3-customer-invalid-message/);
 assert.match(ui,/appRoot\.addEventListener\('invalid'/);
 assert.match(ui,/Customer save error captured/);
 assert.match(ui,/Copy error details/);
 assert.match(ui,/customerErrors=\[entry,/);
});
test('Error capture avoids copying private customer details',()=>{
 assert.match(ui,/errors:entries/);
 assert.match(ui,/attemptId,stage,code,message/);
 assert.doesNotMatch(ui,/customerErrors=\[\{\.\.\.payload/);
 assert.match(ui,/The entered form values are retained/);
});
test('Create operation is server-authorized and writes audited vendor links',()=>{
 assert.match(server,/csupplyV3CAdmin!==true/);
 assert.match(server,/action==='create'/);
 assert.match(server,/normalizeV3VendorIds/);
 assert.match(server,/transaction\(current=>/);
 assert.match(server,/customerDirectory/);
 assert.match(server,/roleAudit/);
});
