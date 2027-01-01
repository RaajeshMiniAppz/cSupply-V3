import test from 'node:test';import assert from 'node:assert/strict';import {ADMIN_SCREENS,ADMIN_FIXTURES,isV3SuperAdmin,canOpenAdminWorkspace,normalizeAdminScreen,filterAdminRows} from './super-admin.js';
test('all seven guided admin destinations are unique',()=>{assert.equal(ADMIN_SCREENS.length,7);assert.equal(new Set(ADMIN_SCREENS.map(x=>x[0])).size,7)});
test('email alone does not grant admin',()=>assert.equal(isV3SuperAdmin({status:'ready',role:'customer',user:{email:'rrptvs@gmail.com',emailVerified:true}}),false));
test('verified server-authorized role enables admin workspace',()=>assert.equal(isV3SuperAdmin({status:'ready',role:'superAdmin',user:{emailVerified:true}}),true));
test('unverified or pending account cannot gain administrator access',()=>{assert.equal(isV3SuperAdmin({status:'ready',role:'superAdmin',user:{emailVerified:false}}),false);assert.equal(canOpenAdminWorkspace({access:{status:'unassigned',role:'superAdmin'},demoMode:false}),false)});
test('demo previews do not imply permission',()=>assert.equal(canOpenAdminWorkspace({access:null,demoMode:true}),true));
test('unknown admin pages normalize to dashboard',()=>assert.equal(normalizeAdminScreen('../secrets'),'admin-home'));
test('search filters only in-memory demo fixtures',()=>assert.equal(filterAdminRows(ADMIN_FIXTURES.vendors,'equipment').length,1));
