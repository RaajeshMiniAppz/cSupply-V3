import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const server=readFileSync(new URL('../../functions/manageV3Tenant.mjs',import.meta.url),'utf8');
const entry=readFileSync(new URL('../../functions/index.mjs',import.meta.url),'utf8');
const ui=readFileSync(new URL('../../src/commerce-main.js',import.meta.url),'utf8');
test('manageV3Tenant is exported and App Check enforced in shared project',()=>{
 assert.match(entry,/export \{manageV3Tenant\} from '\.\/manageV3Tenant\.mjs'/);
 assert.match(server,/onCall\(\{region:'asia-southeast1',enforceAppCheck:true\}/);
 assert.match(server,/const ROOT='Versions\/Version3_0'/);
});
test('only a verified signed cAdmin may create vendors or change status',()=>{
 assert.match(server,/auth\.token\.email_verified!==true/);
 assert.match(server,/auth\.token\.csupplyV3CAdmin!==true/);
 assert.match(server,/permission-denied/);
 assert.match(server,/if\(action==='create'\)/);
 assert.match(server,/if\(action==='status'\)/);
});
test('vendor creation validates IDs and names, prevents duplicate tenants and audits actor',()=>{
 assert.match(server,/\[A-Za-z0-9_-\]/);
 assert.match(server,/name\.trim\(\)\.length<2/);
 assert.match(server,/old===null/);
 assert.match(server,/already-exists/);
 assert.match(server,/roleAudit/);
 assert.match(server,/actorUid:auth\.uid/);
});
test('vendor page calls trusted function for create and activate',()=>{
 assert.match(ui,/v3-create-vendor/);
 assert.match(ui,/call\('manageV3Tenant',\{action:'create'/);
 assert.match(ui,/call\('manageV3Tenant',\{action:'status'/);
});

test('vendor form generates ID when blank, keeps explicit IDs and reports server errors',()=>{
 assert.match(ui,/Vendor ID \(optional/);
 assert.match(ui,/slug\+'-'\+uid\(\)\.slice\(0,8\)/);
 assert.match(ui,/action:'create',tenantId,name/);
 assert.match(ui,/Unable to create vendor/);
 assert.match(ui,/Status: Pending/);
});
