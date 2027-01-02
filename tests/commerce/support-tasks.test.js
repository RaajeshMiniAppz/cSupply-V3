import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const backend=readFileSync(new URL('../../functions/manageV3Support.mjs',import.meta.url),'utf8');
const module=readFileSync(new URL('../../src/v3-support.js',import.meta.url),'utf8');
const main=readFileSync(new URL('../../src/commerce-main.js',import.meta.url),'utf8');
const css=readFileSync(new URL('../../src/commerce.css',import.meta.url),'utf8');
const entry=readFileSync(new URL('../../functions/index.mjs',import.meta.url),'utf8');
test('Support floating button exists on every V3 route with accessible modal',()=>{
 assert.match(main,/mountV3Support/);
 assert.match(module,/document\.body\.append\(fab\)/);
 assert.match(module,/aria-modal/);
 assert.match(module,/support-tab/);
 assert.match(module,/Open items/);
 assert.match(module,/Closed items/);
 assert.match(module,/Escape/);
 assert.match(css,/\.v3-support-fab/);
});
test('Support and Corrections is a cAdmin-only navigation page',()=>{
 assert.match(main,/\['supports','Supports'\]/);
 assert.match(main,/case 'supports':return supports\(\)/);
 assert.match(main,/v3-support-admin-root/);
 assert.match(module,/isAdmin\(\)/);
 assert.match(module,/Mark done/);
 assert.match(module,/refreshAdmin|renderAdmin/);
});
test('Support callable stays inside V3 and enforces App Check and authorship',()=>{
 assert.match(backend,/const ROOT='Versions\/Version3_0'/);
 assert.match(backend,/enforceAppCheck:true/);
 assert.match(backend,/if\(!auth\)fail\('unauthenticated'/);
 assert.match(backend,/!isAdmin&&existing\.reporterUid!==uid/);
 assert.match(backend,/if\(!isAdmin\)fail\('permission-denied','Only cAdmin/);
 assert.match(backend,/createdAt/);
 assert.match(backend,/closedByRole:'cAdmin'/);
 assert.match(backend,/history:/);
 assert.match(entry,/manageV3Support/);
});
test('All attachments are validated and stored privately under V3-only prefix',()=>{
 assert.match(backend,/validateVendorFile/);
 assert.match(backend,/MAX_FILES=5/);
 assert.match(backend,/cSupply\/V3\/supportTasks\//);
 assert.match(backend,/cacheControl:'private, no-store'/);
 assert.match(backend,/contentDisposition:'attachment;/);
 assert.match(backend,/getStorage\(\)\.bucket/);
 assert.doesNotMatch(backend,/getSignedUrl|makePublic|publicUrl/);
 assert.match(module,/\.jpg,\.jpeg,\.png,\.webp,\.pdf,\.docx,\.xlsx/);
 assert.match(module,/file\.size>4\*1024\*1024/);
});
test('Open and Closed support lists scroll on mobile and use cSupply palette',()=>{
 assert.match(css,/\.v3-support-scroll/);
 assert.match(css,/overflow:auto/);
 assert.match(css,/\.v3-support-tab\.selected/);
 assert.match(css,/#985431/);
 assert.match(css,/@media\(max-width:820px\)/);
});
