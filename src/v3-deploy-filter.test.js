import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const workflow=readFileSync(new URL('../.github/workflows/v3-bootstrap-deploy.yml',import.meta.url),'utf8');
const config=JSON.parse(readFileSync(new URL('../firebase.v3-functions.json',import.meta.url),'utf8'));
const entry=readFileSync(new URL('../functions/index.mjs',import.meta.url),'utf8');
test('bootstrap deployment selector includes its Firebase Functions codebase',()=>{
 const codebase=config.functions?.[0]?.codebase;
 assert.equal(codebase,'csupply-v3');
 assert.match(entry,/export \{ensureV3BootstrapCAdmin\}/);
 assert.ok(workflow.includes('--only functions:'+codebase+':ensureV3BootstrapCAdmin'));
 assert.doesNotMatch(workflow,/--only functions:ensureV3BootstrapCAdmin\b/);
});
