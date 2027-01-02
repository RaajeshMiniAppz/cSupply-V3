import test from 'node:test';
import assert from 'node:assert/strict';
import {validateVendorDetails,validateVendorFile,VENDOR_MAX_FILE_BYTES} from '../../functions/vendor-details-validation.mjs';

const good={
 legalName:'Example Medical Supplies Pvt Ltd',tradeName:'Example Medical',
 pan:'ABCDE1234F',gstin:'33ABCDE1234F1Z5',address1:'12 Medical Park',
 city:'Chennai',state:'Tamil Nadu',postalCode:'600001',country:'India',
 website:'https://example.com',email:'OFFICE@EXAMPLE.COM',
 phone:'+91 98765 43210',contactPerson:'Finance Manager'
};
test('validates legal name, Indian PAN/GSTIN and normalized contacts',()=>{
 const d=validateVendorDetails(good);
 assert.equal(d.pan,'ABCDE1234F');assert.equal(d.gstin,good.gstin);
 assert.equal(d.email,'office@example.com');assert.equal(d.website,'https://example.com/');
});
test('rejects incorrect PAN and GSTIN or inconsistent identities',()=>{
 assert.throws(()=>validateVendorDetails({...good,pan:'ABCDE1'}),/PAN/);
 assert.throws(()=>validateVendorDetails({...good,gstin:'33ABCDE1234F1Z'}),/GSTIN/);
 assert.throws(()=>validateVendorDetails({...good,pan:'ABCDE1234Z'}),/same PAN/);
});
test('rejects insecure or malformed contact fields',()=>{
 assert.throws(()=>validateVendorDetails({...good,website:'http://example.com'}),/HTTPS/);
 assert.throws(()=>validateVendorDetails({...good,email:'not-an-email'}),/email/);
 assert.throws(()=>validateVendorDetails({...good,postalCode:'000000'}),/PIN/);
 assert.throws(()=>validateVendorDetails({...good,phone:'123'}),/contact/);
});
test('allows optional statutory fields for overseas suppliers',()=>{
 const d=validateVendorDetails({legalName:'Overseas Medical Group',country:'Kenya',postalCode:'00100'});
 assert.equal(d.country,'Kenya');assert.equal(d.pan,'');assert.equal(d.gstin,'');
});
const bytes=Buffer.from([137,80,78,71,13,10,26,10,0,0,0,0]);
test('accepts validated image attachments',()=>{
 const f=validateVendorFile({name:'Vendor logo.png',contentType:'image/png',base64:bytes.toString('base64'),byteLength:bytes.length});
 assert.equal(f.fileName,'Vendor_logo.png');assert.equal(f.binary.length,bytes.length);
});
test('rejects type spoofing and public HTML/SVG attachments',()=>{
 const data={name:'logo.png',contentType:'image/png',base64:Buffer.from('<html>').toString('base64'),byteLength:6};
 assert.throws(()=>validateVendorFile(data),/does not match/);
 assert.throws(()=>validateVendorFile({...data,contentType:'image/svg+xml'}),/Unsupported/);
});
test('enforces attachment size limits and correct extensions',()=>{
 assert.equal(VENDOR_MAX_FILE_BYTES,4*1024*1024);
 assert.throws(()=>validateVendorFile({name:'unsafe.exe',contentType:'image/png',base64:bytes.toString('base64'),byteLength:bytes.length}),/extension/);
 assert.throws(()=>validateVendorFile({name:'logo.png',contentType:'image/png',base64:bytes.toString('base64'),byteLength:VENDOR_MAX_FILE_BYTES+1}),/4 MB/);
});
