/**
 * cSupply V3 atomic cPanel UAPI deploy (requires protected GitHub environment).
 * Never logs cPanel token or edits outside approved /v3 document root.
 * Leaves existing data and historical hosting backup intact.
 */
import {readFile} from 'node:fs/promises';
import path from 'node:path';
const required=name=>{
 const value=process.env[name];
 if(!value)throw Error('Required protected hosting setting is missing: '+name);
 return value;
};
const host=required('V3_CPANEL_HOST'),username=required('V3_CPANEL_USER');
const token=required('V3_CPANEL_API_TOKEN');
const target=required('V3_CPANEL_TARGET_DIR').replace(/\/+$/,'');
const archivePath=process.argv[2],runId=process.argv[3];
if(!archivePath||!runId||!/^[0-9]+-[0-9]+$/.test(runId))throw Error('Validated archive and release ID are required');
if(!/^[a-z0-9.-]+$/i.test(host)||!/^[a-z0-9_-]+$/i.test(username))throw Error('Invalid cPanel host or user');
if(path.posix.basename(target)!=='v3'||!target.startsWith('/home/'+username+'/')||!target.includes('/csupply.miniappz.in/'))
 throw Error('Hosting target must be the existing cSupply subdomain /v3 folder');
const parent=path.posix.dirname(target),staging=parent+'/v3-staged-'+runId;
const backup=parent+'/v3-backup-'+runId,failed=parent+'/v3-failed-'+runId;
const archiveName='csupply-v3-upload-'+runId+'.tar.gz';
const backupTar=parent+'/v3-backup-'+runId+'.tar.gz';
const base='https://'+host+':2083/execute/';
const auth='cpanel '+username+':'+token;
async function api(name,params={},body=null){
 const url=new URL(name,base);
 for(const [k,v] of Object.entries(params))url.searchParams.set(k,String(v));
 const res=await fetch(url,{method:body?'POST':'GET',headers:{Authorization:auth},body,signal:AbortSignal.timeout(120000)});
 if(!res.ok)throw Error('cPanel '+name+' returned HTTP '+res.status);
 const raw=await res.text();
 let payload;try{payload=JSON.parse(raw)}catch{throw Error('cPanel '+name+' returned non-JSON content')}
 const result=payload.result;
 if(result?.status!==1||result?.errors?.length)
  throw Error('cPanel '+name+' failed: '+JSON.stringify(result?.errors||['status not successful']).slice(0,500));
 return result.data;
}
async function rename(source,destination){
 await api('Fileman/rename_file',{source,destination});
}
async function smoke(){
 const url='https://csupply.miniappz.in/v3/?v3_release='+encodeURIComponent(runId);
 const r=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(30000)});
 if(!r.ok)throw Error('Deployed homepage HTTP '+r.status);
 const html=await r.text();
 if(!html.toLowerCase().includes('csupply')||!html.includes('/v3/'))throw Error('Deployed HTML is not a valid cSupply V3 build');
 const assets=[...html.matchAll(/(?:src|href)="(\/v3\/assets\/[^"]+)"/g)].map(x=>x[1]);
 if(!assets.length)throw Error('No V3 compiled assets were found');
 for(const asset of assets){
  const check=await fetch('https://csupply.miniappz.in'+asset,{cache:'no-store',signal:AbortSignal.timeout(30000)});
  if(!check.ok)throw Error('Missing compiled asset in /v3/: '+check.status);
 }
 console.log('V3 homepage and '+assets.length+' compiled assets verified live.');
}
console.log('V3 cPanel release: safety check of existing target.');
// The old site must already exist. Never create a new V3 directory on the wrong domain.
const existing=await api('Fileman/get_file_content',{dir:target,file:'index.html'});
if(!existing||typeof existing.content!=='string'||!existing.content.toLowerCase().includes('csupply'))
 throw Error('Existing /v3/ index could not be verified. Production untouched.');
console.log('Verified current V3 document root.');
// Make a second, compressed copy before any swap. No legacy site files are touched.
await api('Fileman/compress_files',{source:target,destination:backupTar,type:'tar.gz'});
console.log('Created off-site-path V3 archive backup.');
const bytes=await readFile(archivePath);
if(bytes.length<2000||bytes.length>25*1024*1024)throw Error('Unexpected release archive size');
const form=new FormData();
form.append('file-0',new Blob([bytes],{type:'application/gzip'}),archiveName);
await api('Fileman/upload_files',{dir:parent,overwrite:0},form);
console.log('Uploaded new V3 release archive.');
// Archive contains one top-level v3-staged-RUN_ID directory. This leaves V3 live untouched.
await api('Fileman/extract_file',{source:parent+'/'+archiveName,destination:parent});
const candidate=await api('Fileman/get_file_content',{dir:staging,file:'index.html'});
if(!candidate||typeof candidate.content!=='string'||!candidate.content.toLowerCase().includes('csupply'))
 throw Error('Staged V3 website failed verification. Existing live site untouched.');
console.log('Staged V3 release validated.');
let oldMoved=false,newMoved=false;
try{
 await rename(target,backup);oldMoved=true;
 await rename(staging,target);newMoved=true;
 await smoke();
 console.log('SUCCESS: V3 hosting promoted. Previous version retained in '+path.posix.basename(backup));
}catch(err){
 console.error('V3 release failed; attempting hosting rollback (no data deletion).',err.message);
 try{
  if(newMoved)await rename(target,failed);
  if(oldMoved)await rename(backup,target);
  console.log('Previous V3 directory restored.');
 }catch(rollbackError){console.error('ROLLBACK FAILURE: Restore prior V3 directory manually using cPanel File Manager.',rollbackError.message);}
 throw err;
}
