import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const bootstrap=readFileSync(new URL('../functions/ensureV3BootstrapSuperAdmin.mjs',import.meta.url),'utf8');
const assign=readFileSync(new URL('../functions/assignV3UserRole.mjs',import.meta.url),'utf8');
const client=readFileSync(new URL('./v3-auth.js',import.meta.url),'utf8');
test('bootstrap uses trusted Firebase Auth account and server-side claims',()=>{
 assert.match(bootstrap,/getAuth\(\)\.getUser\(caller\.uid\)/);
 assert.match(bootstrap,/isEligibleBootstrapAuthUser/);
 assert.match(bootstrap,/setCustomUserClaims/);
 assert.match(bootstrap,/enforceAppCheck:true/);
 assert.match(bootstrap,/Versions\/Version3_0/);
});
test('bootstrap is requested automatically at authentication and requires a signed token refresh',()=>{
 assert.match(client,/ensureV3BootstrapSuperAdmin/);
 assert.match(client,/getIdToken\(true\)/);
 assert.match(client,/claims\.csupplyV3SuperAdmin===true/);
});
test('ordinary role-assignment server function cannot downgrade protected bootstrap accounts',()=>{
 assert.match(assign,/isV3BootstrapEmail\(target\.email\)/);
 assert.match(assign,/permission-denied/);
});
