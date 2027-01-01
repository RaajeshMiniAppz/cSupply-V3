import test from 'node:test';import assert from 'node:assert/strict';
import {validateV3Profile,v3ProfilePath} from './v3-onboarding.js';
test('profile onboarding accepts minimal details without privilege fields',()=>{const result=validateV3Profile({displayName:'Jane Doe',accountIntent:'vendor',role:'superAdmin',tenantId:'other'});assert.equal(result.displayName,'Jane Doe');assert.equal(result.role,undefined);assert.equal(result.tenantId,undefined)});
test('invalid onboarding intent fails',()=>assert.throws(()=>validateV3Profile({displayName:'Jane',accountIntent:'superAdmin'})));
test('profile path is V3-only',()=>assert.equal(v3ProfilePath('uid_123'),'/Versions/Version3_0/profiles/uid_123'));
test('profile path rejects malicious id',()=>assert.throws(()=>v3ProfilePath('../other')));
