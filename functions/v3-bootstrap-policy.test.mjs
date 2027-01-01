import test from 'node:test';
import assert from 'node:assert/strict';
import {V3_BOOTSTRAP_EMAILS,isV3BootstrapEmail,isEligibleBootstrapAuthUser} from './v3-bootstrap-policy.mjs';
const account=(email='rrptvs@gmail.com')=>({uid:'known-uid',email,emailVerified:true,disabled:false});
test('bootstrap only accepts the two corrected V3 emails',()=>{
 assert.deepEqual(V3_BOOTSTRAP_EMAILS,['rrptvs@gmail.com','raajesh@miniappz.in']);
 assert.equal(isV3BootstrapEmail('RAAJESH@miniappz.in'),true);
 assert.equal(isV3BootstrapEmail('raajesh@miniapz.in'),false);
 assert.equal(isV3BootstrapEmail('stranger@example.com'),false);
});
test('trusted bootstrap requires an enabled verified matching UID',()=>{
 assert.equal(isEligibleBootstrapAuthUser(account(),'known-uid'),true);
 assert.equal(isEligibleBootstrapAuthUser(account('raajesh@miniappz.in'),'known-uid'),true);
 assert.equal(isEligibleBootstrapAuthUser({...account(),emailVerified:false},'known-uid'),false);
 assert.equal(isEligibleBootstrapAuthUser({...account(),disabled:true},'known-uid'),false);
 assert.equal(isEligibleBootstrapAuthUser(account(),'different-uid'),false);
 assert.equal(isEligibleBootstrapAuthUser(account('other@example.com'),'known-uid'),false);
});
