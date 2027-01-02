import {createHash} from 'node:crypto';

export const V3_INVITATION_TTL_MS=30*24*60*60*1000;
const ROLES=new Set(['customer','tenantStaff','tenantAdmin']);
export function normalizeInvitationEmail(value){
 if(typeof value!=='string')throw Error('Enter a valid email address');
 const email=value.trim().toLowerCase();
 if(email.length>254||email.length<5||! /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
  throw Error('Enter a valid email address');
 return email;
}
export function invitationKey(email){
 return createHash('sha256').update(normalizeInvitationEmail(email)).digest('hex');
}
export function validateInvitationRole(role,isCAdmin){
 if(!ROLES.has(role))throw Error('Unsupported invitation role');
 if(!isCAdmin&&role==='tenantAdmin')throw Error('Only cAdmin may invite a Vendor Admin');
 return role;
}
export function validateInvitationScope({tenantId,customerId,role},isCAdmin){
 if(typeof tenantId!=='string'||! /^[A-Za-z0-9_-]{1,96}$/.test(tenantId))throw Error('Select a valid vendor');
 validateInvitationRole(role,isCAdmin);
 if(role==='customer'){
  if(typeof customerId!=='string'||! /^[A-Za-z0-9_-]{1,96}$/.test(customerId))throw Error('Select an active customer');
  return {tenantId,role,customerId};
 }
 return {tenantId,role,customerId:null};
}
export function sameMembership(existing,invite){
 return existing?.active===true&&existing.tenantId===invite.tenantId&&existing.role===invite.role
  &&(existing.customerId||null)===(invite.customerId||null);
}
