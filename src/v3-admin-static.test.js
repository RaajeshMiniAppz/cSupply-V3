import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const code=readFileSync(new URL('./v3-admin-api.js',import.meta.url),'utf8');
test('Admin operations use trusted Firebase callable functions',()=>{assert.match(code,/httpsCallable/);assert.match(code,/assignV3UserRole/);assert.match(code,/manageV3Tenant/);});
test('No direct browser-side tenant role write',()=>assert.doesNotMatch(code,/set\(ref\(db.*memberships/));
const rules=JSON.parse(readFileSync(new URL('../firebase/candidate-rules.json',import.meta.url),'utf8')).rules;
test('Candidate has no inherited root read',()=>assert.equal(rules['.read'],undefined));
test('Candidate blocks broad V3 reads',()=>{assert.equal(rules.Versions.Version3_0['.read'],false);assert.equal(rules.Versions.Version3_0['.write'],false)});
