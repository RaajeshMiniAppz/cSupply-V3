import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const main=readFileSync(new URL('./main.js',import.meta.url),'utf8');
const auth=readFileSync(new URL('./v3-auth.js',import.meta.url),'utf8');
const ui=readFileSync(new URL('./v3-auth-ui.js',import.meta.url),'utf8');
test('sign-in is profile-only and offers Google',()=>{assert.match(main,/profileMenu\(\)/);assert.match(main,/data-auth=\"google\"/);assert.doesNotMatch(main,/<main id=\"main\">\$\{authBox\(\)\}/);});
test('Google sign-in uses Firebase popup provider',()=>{assert.match(auth,/GoogleAuthProvider/);assert.match(auth,/signInWithPopup\(auth,provider\)/);});
test('Google action is handled by authenticated Firebase UI adapter',()=>{assert.match(ui,/loginWithGoogleV3/);assert.match(ui,/action==='google'/);});
