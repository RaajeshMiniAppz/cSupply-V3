import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
const script=readFileSync(new URL('../../scripts/v3-cpanel-uapi-release.mjs',import.meta.url),'utf8');
const workflow=readFileSync(new URL('../../.github/workflows/v3-cpanel-uapi-release.yml',import.meta.url),'utf8');
test('cPanel deploy script parses as Node ESM and validates one exact V3 docroot',()=>{
 const check=spawnSync(process.execPath,['--check',new URL('../../scripts/v3-cpanel-uapi-release.mjs',import.meta.url).pathname],{encoding:'utf8'});
 assert.equal(check.status,0,check.stderr);
 assert.match(script,/path\.posix\.basename\(target\)!=='v3'/);
 assert.match(script,/target\.startsWith\('\/home\/'\+username\+'\/'\)/);
 assert.match(workflow,/Wrong V3 target dir/);
});
test('cPanel publish does not start without protected token and App Check site key',()=>{
 assert.match(workflow,/secrets\.V3_CPANEL_API_TOKEN/);
 assert.match(workflow,/vars\.VITE_V3_APPCHECK_SITE_KEY/);
 assert.match(workflow,/test -n "\$V3_CPANEL_API_TOKEN"/);
 assert.match(workflow,/test -n "\$VITE_V3_APPCHECK_SITE_KEY"/);
});
test('cPanel V3 deployment takes archive backup and performs rollback without hard delete',()=>{
 assert.match(script,/Fileman\/compress_files/);
 assert.match(script,/Fileman\/upload_files/);
 assert.match(script,/Fileman\/extract_file/);
 assert.match(script,/Fileman\/rename_file/);
 assert.match(script,/oldMoved=false,newMoved=false/);
 assert.match(script,/Previous V3 directory restored/);
 assert.doesNotMatch(script,/Fileman\/delete_file|Fileman\/trash_file/);
});
test('A successful cPanel release requires real homepage plus compiled asset verification',()=>{
 assert.match(script,/v3_release/);
 assert.match(script,/assets/);
 assert.match(script,/compiled assets verified live/);
 assert.match(workflow,/npm test/);
 assert.match(workflow,/npm run build/);
});
