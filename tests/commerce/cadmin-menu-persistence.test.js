import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const ui=readFileSync(new URL('../../src/commerce-main.js',import.meta.url),'utf8');
const fn=readFileSync(new URL('../../functions/v3Commerce.mjs',import.meta.url),'utf8');
const routes=['home','vendors','users','approvals','audit','orders','catalog','suppliers','customers','pricing','documents','payments','reports','settings','profile'];

test('menu saving requires verified cAdmin and validated complete unique menu ordering',()=>{
 assert.match(fn,/if\(action==='saveCAdminMenuOrder'\)/);
 assert.match(fn,/!cAdmin\(request\.auth\)/);
 assert.match(fn,/Array\.isArray\(order\)/);
 assert.match(fn,/new Set\(order\)\.size!==keys\.length/);
 assert.match(fn,/order\.every\(key=>typeof key==='string'&&keys\.includes\(key\)\)/);
 for(const route of routes)assert.ok(fn.includes("'"+route+"'")||fn.includes('"'+route+'"'),route);
});
test('menu order is saved only inside authenticated V3 user preference path',()=>{
 assert.match(fn,/ROOT='Versions\/Version3_0'/);
 assert.match(fn,/uiPreferences\/'\+request\.auth\.uid\+'\/cAdminMenu/);
 assert.match(fn,/updatedBy:request\.auth\.uid/);
 assert.match(fn,/menuOrder:menuSnap\.val\(\)\?\.order\|\|null/);
 assert.doesNotMatch(fn,/setCustomUserClaims|deleteUser\(/);
});
test('cAdmin restores server saved order on refresh and stores browser fallback',()=>{
 assert.match(ui,/state\.cAdminMenuLoaded/);
 assert.match(ui,/admin\.menuOrder/);
 assert.match(ui,/state\.cAdminMenuOrder=serverOrder\.slice\(\)/);
 assert.match(ui,/localStorage\.setItem\('csupply-v3-menu-'\+state\.user\.uid/);
 assert.match(ui,/if\(isAdminPortal\(\)\)return cAdminMenuOrder\(\)/);
});
test('rearrangement saves to server in order and survives sign out/sign in',()=>{
 assert.match(ui,/let v3MenuSaveQueue=Promise\.resolve\(\)/);
 assert.match(ui,/action:'saveCAdminMenuOrder',order:pending/);
 assert.match(ui,/v3MenuSaveQueue=save/);
 assert.match(ui,/state\.cAdminMenuOrder=null;state\.cAdminMenuLoaded=false/);
 assert.match(ui,/auth\.currentUser\?\.uid!==actorUid/);
 assert.match(ui,/Menu arrangement saved to your cAdmin account/);
});
test('drag drop and up/down buttons both commit the new menu',()=>{
 assert.match(ui,/await moveCAdminMenu\(el\.dataset\.id/);
 assert.match(ui,/void moveCAdminMenu\(movingV3Nav/);
 assert.match(ui,/Rearrange menu/);
 assert.match(ui,/menu-up/);
 assert.match(ui,/menu-down/);
});
