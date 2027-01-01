export const V3_BOOTSTRAP_EMAILS=Object.freeze(['rrptvs@gmail.com','raajesh@miniappz.in']);
export const normalizedEmail=email=>typeof email==='string'?email.trim().toLowerCase():'';
export const isV3BootstrapEmail=email=>V3_BOOTSTRAP_EMAILS.includes(normalizedEmail(email));
export const isEligibleBootstrapAuthUser=(user,callerUid)=>Boolean(user&&!user.disabled&&user.emailVerified===true&&user.uid===callerUid&&isV3BootstrapEmail(user.email));