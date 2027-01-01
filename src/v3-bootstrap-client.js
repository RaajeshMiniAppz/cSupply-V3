// Candidate detection only. Server verifies UID and Auth email before granting authority.
export const V3_BOOTSTRAP_CANDIDATES=Object.freeze(['rrptvs@gmail.com','raajesh@miniappz.in']);
export const isV3BootstrapEmail=email=>typeof email==='string'&&V3_BOOTSTRAP_CANDIDATES.includes(email.trim().toLowerCase());
