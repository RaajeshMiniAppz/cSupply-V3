import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const ui=readFileSync(new URL('../../src/commerce-main.js',import.meta.url),'utf8');
const fn=readFileSync(new URL('../../functions/manageV3Tenant.mjs',import.meta.url),'utf8');
test('cAdmin vendors list has an editable Vendor details button',()=>{
 assert.match(ui,/vendor-details/);assert.match(ui,/vendorDetailsPanel\(\)/);
 assert.match(ui,/v3-vendor-details-form/);assert.match(ui,/v3-vendor-upload-form/);
 assert.match(ui,/legalName/);assert.match(ui,/gstin/);assert.match(ui,/pan/);
});
test('details and files use the trusted cAdmin-only callable',()=>{
 for(const operation of ['getDetails','saveDetails','uploadFile','readFile','deleteFile'])
  assert.ok(fn.includes("'"+operation+"'"),'Missing '+operation);
 assert.match(fn,/csupplyV3CAdmin/);
 assert.match(fn,/enforceAppCheck:true/);
 assert.match(fn,/vendorPrivate\/\$\{tenantId\}/);
 assert.match(fn,/getStorage\(\)\.bucket\('csupply-fb75b\.firebasestorage\.app'\)/);
});
test('no public storage URLs or direct client-side vendor legal writes',()=>{
 assert.doesNotMatch(fn,/makePublic|publicUrl|getSignedUrl|firebase-admin\/storage.*makePublic/);
 assert.doesNotMatch(ui,/set\(ref\(db,.*vendorPrivate/);
 assert.match(fn,/vendorDetailsUpdated/);
 assert.match(fn,/vendorFileUploaded/);
 assert.match(fn,/vendorFileDeleted/);
});
test('attachment downloads verify vendor and record metadata',()=>{
 assert.match(fn,/metadata\.objectPath\?\.startsWith/);
 assert.match(fn,/data\.length!==metadata\.byteLength/);
 assert.match(fn,/category==='photo'/);
 assert.match(ui,/URL\.createObjectURL/);
 assert.match(ui,/vendor-download-file/);
});
