import {v3Path} from './config.js';
// New-platform profiles are separate from authoritative tenant memberships.
// No client-submitted data here grants a role or tenant permission.
export function validateV3Profile(fields){
 const name=String(fields?.displayName||'').trim();
 const phone=String(fields?.phone||'').trim();
 const organization=String(fields?.organization||'').trim();
 const requestedVendor=String(fields?.requestedVendor||'').trim();
 const intent=String(fields?.accountIntent||'customer');
 if(name.length<2||name.length>100)throw Error('Enter your name (2–100 characters).');
 if(phone && !/^\+?[0-9 ()-]{7,20}$/.test(phone))throw Error('Enter a valid phone number, or leave it blank.');
 if(organization.length>120||requestedVendor.length>120)throw Error('Organization or vendor name is too long.');
 if(!['customer','vendor'].includes(intent))throw Error('Choose a valid account type.');
 return {displayName:name,phone,organization,requestedVendor,accountIntent:intent};
}
export function v3ProfilePath(uid){if(typeof uid!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(uid))throw Error('Invalid UID');return v3Path(`profiles/${uid}`)}
