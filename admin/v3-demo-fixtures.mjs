/**
 * V3 synthetic-data operator CLI. DRY RUN BY DEFAULT.
 * Requires firebase-admin, trusted ADC, and an explicit command + confirmation.
 * Never used by the browser or CI deployment workflows.
 */
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const id='v3-demo-20270101';
const root='Versions/Version3_0/demoFixtures/'+id;
const databaseURL='https://csupply-fb75b-default-rtdb.asia-southeast1.firebasedatabase.app';
const dataset=JSON.parse(readFileSync(new URL('../demo-data/v3-demo-20270101.json',import.meta.url),'utf8'));
const mode=process.argv.includes('--seed')?'seed':process.argv.includes('--delete')?'delete':'dry';
if(!['seed','delete'].includes(mode)){
 console.log('DRY RUN: no Firebase connection, read or write. Destination:',root,'\nDataset:',id,'vendors:',Object.keys(dataset.vendors).length,'orders:',Object.keys(dataset.orders).length);
 process.exit(0);
}
if(process.argv.includes('--seed')&&process.argv.includes('--delete'))throw Error('Choose exactly one operation');
if(!process.argv.includes('--confirm='+id))throw Error('Explicit --confirm='+id+' required');
if(!process.env.GOOGLE_APPLICATION_CREDENTIALS)throw Error('Trusted operator GOOGLE_APPLICATION_CREDENTIALS is required');
const {initializeApp,applicationDefault}=await import('firebase-admin/app');
const {getDatabase}=await import('firebase-admin/database');
initializeApp({credential:applicationDefault(),projectId:'csupply-fb75b',databaseURL});
const ref=getDatabase().ref(root);
let allowed=false;
const result=await ref.transaction(current=>{
 if(mode==='seed'){
  if(current!==null)return;
  allowed=true;return dataset;
 }
 if(!current||current._meta?.datasetId!==id||current._meta?.isDemo!==true||current._meta?.schemaVersion!==1)return;
 allowed=true;return null;
},undefined,false);
if(!result.committed||!allowed)throw Error('Transaction aborted: dataset exists, missing, or marker does not match. Nothing changed.');
console.log(mode==='seed'?'Demo dataset seeded':'Demo dataset removed',root);
