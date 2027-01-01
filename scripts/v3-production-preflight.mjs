/**
 * Production cSupply V3 RTDB preflight (READ-ONLY).
 * Checks actual deployed rules and Auth identities using trusted Google ADC.
 * Does not write claims, data, functions, or rules.
 *
 * Run only with authorized credentials, NOT with a browser Firebase API key.
 */
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {GoogleAuth} from 'google-auth-library';
import {initializeApp,applicationDefault} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {createHash} from 'node:crypto';

const PROJECT='csupply-fb75b';
const ROOT='https://csupply-fb75b-default-rtdb.asia-southeast1.firebasedatabase.app';
const V3='Version3_0';
const EXPECTED_ROOT="auth != null && auth.token.super_admin === true && root.child('users').child(auth.uid).child('active').val() !== false";
const LEGACY=['users','tenantMembers','platform','tenants','userNotifications'];
const ADMIN_EMAILS=['rrptvs@gmail.com','raajesh@miniappz.in'];
const candidate=JSON.parse(readFileSync(new URL('../firebase/candidate-rules.json',import.meta.url),'utf8'));
const auth=new GoogleAuth({scopes:[
 'https://www.googleapis.com/auth/userinfo.email',
 'https://www.googleapis.com/auth/firebase.database',
 'https://www.googleapis.com/auth/cloud-platform'
]});
const client=await auth.getClient();
const access=await client.getAccessToken();
if(!access.token)throw Error('Unable to acquire trusted Google OAuth2 token');
const response=await fetch(ROOT+'/.settings/rules.json',{
 headers:{Authorization:'Bearer '+access.token}
});
if(!response.ok)throw Error('Unable to read deployed RTDB rules (HTTP '+response.status+'). No changes made.');
const live=await response.json();
if(!live?.rules||typeof live.rules!=='object')throw Error('Invalid deployed rules response');
const canonical=o=>JSON.stringify(o);
const sha=o=>createHash('sha256').update(canonical(o)).digest('hex');
const report={
 projectId:PROJECT,
 databaseUrl:ROOT,
 currentRulesSha256:sha(live),
 rootReadMatchesPriorBaseline:live.rules['.read']===EXPECTED_ROOT,
 candidateUsesV3CAdmin:canonical(candidate.rules.Versions?.[V3]||{}).includes('csupplyV3CAdmin'),
 candidateRejectsOldV3Claim:!canonical(candidate.rules.Versions?.[V3]||{}).includes('csupplyV3SuperAdmin'),
 legacyBranchNamesMatch:LEGACY.every(key=>Object.hasOwn(live.rules,key)),
 existingVersionsRulesPresent:Object.hasOwn(live.rules,'Versions'),
 // Print only structural metadata/hashes, never the contents of production rules.
 rootReadPresent:Object.hasOwn(live.rules,'.read'),
 rootReadSha256:Object.hasOwn(live.rules,'.read')?sha(live.rules['.read']):null,
 existingVersionsChildren:Object.keys(live.rules.Versions||{}).filter(k=>!k.startsWith('.')),
 existingV3RulesSha256:live.rules.Versions?.[V3]?sha(live.rules.Versions[V3]):null,
 candidateV3RulesSha256:sha(candidate.rules.Versions?.[V3]||{}),
 deployedV3UsesCAdmin:canonical(live.rules.Versions?.[V3]||{}).includes('csupplyV3CAdmin'),
 deployedV3UsesObsoleteClaim:canonical(live.rules.Versions?.[V3]||{}).includes('csupplyV3SuperAdmin'),
 legacyBranchDiffs:LEGACY.filter(key=>canonical(live.rules[key])!==canonical(candidate.rules[key])),
 currentRulesHaveRootRead:Object.hasOwn(live.rules,'.read'),
 preflightReason:!Object.hasOwn(live.rules,'Versions')&&live.rules['.read']===EXPECTED_ROOT
   ?'Previous baseline matches; continue protected checks.'
   :'Production rules have drifted or already include a Versions branch; manual legacy-compatible merge required.',
 accountChecks:[],
};
initializeApp({credential:applicationDefault(),projectId:PROJECT});
for(const email of ADMIN_EMAILS){
 try{
  const u=await getAuth().getUserByEmail(email);
  report.accountChecks.push({email,exists:true,enabled:!u.disabled,verified:u.emailVerified,
   v3CAdminClaim:u.customClaims?.csupplyV3CAdmin===true,
   obsoleteV3Claim:u.customClaims?.csupplyV3SuperAdmin===true,
   uidSha256:createHash('sha256').update(u.uid).digest('hex').slice(0,16)});
 }catch(err){
  if(err.code==='auth/user-not-found')report.accountChecks.push({email,exists:false});
  else throw err;
 }
}
if(report.rootReadMatchesPriorBaseline&&report.candidateUsesV3CAdmin&&report.candidateRejectsOldV3Claim&&report.legacyBranchNamesMatch&&!report.existingVersionsRulesPresent){
 const next=structuredClone(live);
 const inherited=next.rules['.read'];
 delete next.rules['.read'];
 for(const branch of LEGACY){
  const child=next.rules[branch];
  const existing=child['.read'];
  child['.read']=existing?('('+existing+') || ('+inherited+')'):inherited;
 }
 next.rules.Versions={Version3_0:candidate.rules.Versions.Version3_0};
 // No data, user roles or pre-existing legacy subtree rules are modified.
 const ignoreRead=(obj)=>{const copy=structuredClone(obj);delete copy['.read'];return copy;};
 for(const branch of LEGACY){
  if(canonical(ignoreRead(next.rules[branch]))!==canonical(ignoreRead(live.rules[branch])))
   throw Error('Unexpected legacy mutation at '+branch);
 }
 if(next.rules['.read']!==undefined)throw Error('Root read grant remains');
 report.proposedRulesSha256=sha(next);
 report.preflightReady=report.accountChecks.every(a=>a.exists&&a.enabled&&a.verified);
 mkdirSync('preflight-output',{recursive:true});
 // Local ephemeral files: NEVER publish the production rules into a public GitHub artifact.
 writeFileSync('preflight-output/current-rules.private.json',JSON.stringify(live,null,2));
 writeFileSync('preflight-output/proposed-rules.private.json',JSON.stringify(next,null,2));
}else report.preflightReady=false;
report.auditCompleted=true;
report.rulesReadyForDeployment=Boolean(report.preflightReady&&report.deployedV3UsesCAdmin&&!report.deployedV3UsesObsoleteClaim);
report.nextAction=report.rulesReadyForDeployment
 ?'Production cAdmin rules already appear present; verify individual authorization cases before any write.'
 :'Existing RTDB rules need a separately approved live-baseline comparison and legacy-client regression. No rules were changed.';
console.log(JSON.stringify(report,null,2));
// A completed read-only audit returns success even when a release gate is blocked.
// Never interpret this exit code as permission to deploy production rules.
