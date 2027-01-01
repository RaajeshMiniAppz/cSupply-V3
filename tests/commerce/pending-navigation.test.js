import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const app=readFileSync(new URL('../../src/commerce-main.js',import.meta.url),'utf8');
test('pending user gets route-specific access explanation, not an unrelated profile page',()=>{
 assert.match(app,/function restrictedPage\(route\)/);
 assert.match(app,/label\+' — Access pending'/);
 assert.match(app,/return restrictedPage\(route\)/);
 assert.ok(app.includes('data-route=\"profile\"'));
});
test('switching Firebase identities clears previous errors and notices',()=>{
 assert.match(app,/state\.customerId=null;state\.error='';state\.notice='';/);
});
