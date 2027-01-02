import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {normalizeV3Customer,customerSaveDecision} from '../../functions/v3-customer-record.mjs';
const ui=readFileSync(new URL('../../src/commerce-main.js',import.meta.url),'utf8');
const fn=readFileSync(new URL('../../functions/v3Commerce.mjs',import.meta.url),'utf8');
test('Creates valid minimal customer safely',()=>{
 const record=normalizeV3Customer({name:'A New Customer'});
 assert.equal(record.name,'A New Customer');assert.equal(record.email,'');assert.equal(record.status,'active');
 assert.equal(record.address1,'');
});
test('Updates customer contact and address without removing prior history',()=>{
 const existing={id:'C-100',name:'Old',status:'active',legacyCode:'A',createdAt:100};
 const changed=customerSaveDecision(existing,normalizeV3Customer({name:'New Customer',email:'Test@Example.COM',phone:'+91 98765 43210',website:'https://example.com',address1:'Building 11',city:'Chennai'}));
 assert.equal(changed.legacyCode,'A');assert.equal(changed.createdAt,100);
 assert.equal(changed.name,'New Customer');assert.equal(changed.email,'test@example.com');
 assert.equal(changed.city,'Chennai');assert.equal(changed.phone,'+91 98765 43210');
});
test('Edit Customer accepts blank fields while retaining original name and history',()=>{
 const existing={id:'C-100',name:'Original Hospital',status:'active',createdAt:123,history:{event1:{actorUid:'u'}}};
 const details=normalizeV3Customer({name:'',email:'',phone:'',website:'',city:'',address1:''},{allowBlankName:true});
 const saved=customerSaveDecision(existing,details);
 assert.equal(saved.name,'Original Hospital');
 assert.equal(saved.email,'');
 assert.equal(saved.phone,'');
 assert.equal(saved.address1,'');
 assert.equal(saved.createdAt,123);
 assert.deepEqual(saved.history,existing.history);
 assert.throws(()=>customerSaveDecision(null,details),/required to create/);
});
test('Edit Customer has no mandatory detail fields and does not contain a GST checkbox',()=>{
 assert.match(ui,/const fields=editing\?cf\('id','Customer ID','text','readonly'\)/);
 assert.match(ui,/cf\('name','Customer name','text','maxlength="160"'\)/);
 assert.match(ui,/if\(\(!editing&&!payload\.name\)\|\|payload\.name\.length>160\)/);
 assert.match(fn,/allowBlankName:Boolean\(prior\)/);
 assert.doesNotMatch(ui,/GST registered|gstRegistered|gstRegisteredCheckbox/i);
});
test('Reject invalid customer details and insecure URLs',()=>{
 assert.equal(normalizeV3Customer({name:'A'}).name,'A');
 assert.throws(()=>normalizeV3Customer({name:''}),/required/);
 assert.throws(()=>normalizeV3Customer({name:'Valid',email:'not-email'}),/valid customer email/);
 assert.throws(()=>normalizeV3Customer({name:'Valid',website:'http://example.com'}),/HTTPS/);
 assert.throws(()=>normalizeV3Customer({name:'Valid',phone:'abc'}),/contact number/);
 assert.throws(()=>normalizeV3Customer({name:'Valid',status:'archived'}),/Freeze, Archive or Restore/);
 assert.throws(()=>normalizeV3Customer({name:'Valid',city:'x'.repeat(101)}),/100 characters/);
});
test('Reject changes to frozen or archived customer without deleting records',()=>{
 assert.throws(()=>customerSaveDecision({status:'frozen'},normalizeV3Customer({name:'Valid Customer'})),/restore/);
 assert.throws(()=>customerSaveDecision({status:'archived'},normalizeV3Customer({name:'Valid Customer'})),/restore/);
});
test('Customer save transaction commits record and embedded history atomically',()=>{
 assert.match(fn,/if\(action==='saveCustomer'\)/);
 assert.match(fn,/recordRef\.transaction\(existing=>/);
 assert.match(fn,/customerSaveDecision\(existing,fields\)/);
 assert.match(fn,/history:\{\.\.\.\(existing\?\.history\|\|\{\}\)/);
 assert.match(fn,/if\(!tx\.committed\)fail\('failed-precondition'/);
 assert.match(fn,/saved\.history\?\.\[eventId\]/);
 assert.match(fn,/ledger\/events/);
});
test('Customer UI retains a stable ID on retries and reports exact failures',()=>{
 assert.match(ui,/if\(f\.id==='v3-customer-form'\)/);
 assert.match(ui,/if\(!payload\.id\)payload\.id=uid\(\)/);
 assert.match(ui,/state\.customerDraft=\{\.\.\.payload\}/);
 assert.match(ui,/customerSaving/);
 assert.match(ui,/Customer creation error/);
 assert.match(ui,/if\(operation==='edit-customer'\)/);
 assert.match(ui,/if\(operation==='new-customer'/);
});
test('Customer save backend rejects suspended vendor, preserves frozen records',()=>{
 assert.match(fn,/\['suspended','frozen','archived'\]\.includes\(ctx\.vendor\.status\)/);
 assert.match(fn,/customerSaveDecision\(existing,fields\)/);
});
