import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const code=readFileSync(new URL('../admin/v3-cadmin-live-provision.mjs',import.meta.url),'utf8');
const workflow=readFileSync(new URL('../.github/workflows/v3-cadmin-accounts.yml',import.meta.url),'utf8');
test('cAdmin live provisioning requires explicit confirmation and protected workflow',()=>{
 assert.match(code,/--confirm=ACTIVATE-CSUPPLY-V3-CADMIN/);
 assert.match(code,/V3_CADMIN_RELEASE_APPROVED/);
 assert.match(workflow,/environment: csupply-v3-firebase/);
 assert.match(workflow,/workflow_dispatch/);
 assert.doesNotMatch(workflow,/\bon:\s*push/);
});
test('cAdmin activation stays in V3 and preserves unrelated Auth claims',()=>{
 assert.match(code,/ROOT='Versions\/Version3_0'/);
 assert.match(code,/V3_BOOTSTRAP_EMAILS/);
 assert.match(code,/isEligibleBootstrapAuthUser/);
 assert.match(code,/otherClaims/);
 assert.match(code,/csupplyV3CAdmin:true/);
 assert.match(code,/roleAudit/);
 assert.doesNotMatch(code,/getDatabase\(\)\.ref\('users/);
});
test('cAdmin activation re-reads Auth claims and membership after changes',()=>{
 assert.match(code,/getUser\(row\.user\.uid\)/);
 assert.match(code,/verified-after-apply/);
 assert.match(code,/summary\.every\(x=>x\.ready\)/);
});
