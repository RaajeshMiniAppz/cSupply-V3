import {readdir,readFile} from 'node:fs/promises';
import {join} from 'node:path';
const key=String(process.env.VITE_V3_APPCHECK_SITE_KEY||'').trim();
if(!key)throw Error('VITE_V3_APPCHECK_SITE_KEY is missing from this release build');
const files=(await readdir('dist/assets')).filter(n=>n.endsWith('.js'));
if(!files.length)throw Error('No compiled JavaScript assets found');
const embedded=(await Promise.all(files.map(async n=>(await readFile(join('dist/assets',n),'utf8')).includes(key)))).some(Boolean);
if(!embedded)throw Error('App Check site key is not embedded in the compiled frontend');
console.log('App Check site key is present in compiled V3 assets (value not printed).');
