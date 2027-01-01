import test from 'node:test';
import assert from 'node:assert/strict';
// The isolated pure function is mirrored in the UI auth module; runtime SDK imports are exercised by Vite build.
import {resolveAuthorization,explainV3AccessError} from './v3-access.js';
test('email alone cannot grant cAdmin',()=>{
 const u={email:'rrptvs@gmail.com',emailVerified:true};
 assert.equal(resolveAuthorization({user:u,claims:{},membership:null}).role,null);
});
test('verified identity with signed claim grants cAdmin',()=>{
 assert.equal(resolveAuthorization({user:{emailVerified:true},claims:{csupplyV3CAdmin:true},membership:null}).role,'cAdmin');
});
test('unverified identity never gets cAdmin claim privilege',()=>{
 assert.equal(resolveAuthorization({user:{emailVerified:false},claims:{csupplyV3CAdmin:true},membership:null}).role,null);
});
test('active tenant membership receives tenant role',()=>{
 assert.equal(resolveAuthorization({user:{emailVerified:true},claims:{},membership:{active:true,tenantId:'tenant_a',role:'customer'}}).tenantId,'tenant_a');
});
test('inactive membership is denied',()=>{
 assert.equal(resolveAuthorization({user:{emailVerified:true},claims:{},membership:{active:false,tenantId:'tenant_a',role:'customer'}}).status,'unassigned');
});

test('Firebase RTDB permission-denied error receives safe diagnostic',()=>{
 const message=explainV3AccessError({code:'database/permission-denied',message:'Permission denied'});
 assert.match(message,/database denied/);
 assert.match(message,/membership or signed cAdmin claim/);
});
test('permission denials never become an unassigned authorization',()=>{
 assert.match(explainV3AccessError({code:'PERMISSION_DENIED'}),/database denied/);
});

test('obsolete V3 Super Admin claim does not authorize cAdmin',()=>{
 const user={uid:'uid-1',emailVerified:true,email:'rrptvs@gmail.com'};
 assert.equal(resolveAuthorization({user,claims:{csupplyV3SuperAdmin:true},membership:{active:false,role:'cAdmin'}}).status,'unassigned');
 assert.equal(resolveAuthorization({user,claims:{super_admin:true},membership:null}).role,null);
});
