import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const auth=readFileSync(new URL('./v3-auth.js',import.meta.url),'utf8');
const check=readFileSync(new URL('./v3-app-check.js',import.meta.url),'utf8');
test('V3 bootstrap requires App Check and a verified server-signed claim',()=>{
 assert.match(auth,/configureV3AppCheck/);
 assert.match(auth,/VITE_V3_APPCHECK_SITE_KEY/);
 assert.match(auth,/ensureV3BootstrapSuperAdmin/);
 assert.match(auth,/claims\.csupplyV3SuperAdmin===true/);
 assert.match(check,/ReCaptchaEnterpriseProvider/);
});
