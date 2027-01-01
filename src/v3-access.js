export function resolveAuthorization({user,claims,membership}){
  if(!user)return {status:'signed-out',role:null,tenantId:null};
  if(user.emailVerified===true && claims?.csupplyV3SuperAdmin===true)return {status:'ready',role:'superAdmin',tenantId:null};
  // Membership is returned from the database, where rules must enforce own-UID reads.
  if(membership?.active===true && typeof membership.tenantId==='string' && /^[A-Za-z0-9_-]{1,96}$/.test(membership.tenantId) && ['customer','tenantStaff','tenantAdmin'].includes(membership.role)){
    return {status:'ready',role:membership.role,tenantId:membership.tenantId};
  }
  return {status:'unassigned',role:null,tenantId:null};
}

// Firebase RTDB errors have used both database/permission-denied and PERMISSION_DENIED
// across client versions; never reinterpret an authorization failure as a missing membership.
export function explainV3AccessError(error){
 const code=String(error?.code||'').toLowerCase();
 const message=String(error?.message||'').toLowerCase();
 if(code.includes('permission-denied')||code==='permission_denied'||message.includes('permission denied')){
  return 'Signed in, but the V3 database denied the account access check. Ask a platform administrator to verify your V3 membership or signed Super Admin claim and the deployed RTDB rules. No permissions have been changed.';
 }
 if(code.includes('network')||message.includes('network'))return 'Unable to check V3 access due to a network error. Check your connection and try signing in again.';
 return 'Unable to validate V3 access. Contact your platform administrator with the error details; your login remains signed in.';
}
