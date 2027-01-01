import {onCall,HttpsError} from 'firebase-functions/v2/https';
import {initializeApp,getApps} from 'firebase-admin/app';
import {getDatabase} from 'firebase-admin/database';
import {V3_DEMO_FIXTURE,DATASET_ID,validateDemoMarker,summarizeDemoDataset} from './v3-demo-fixture.mjs';
if(!getApps().length)initializeApp();
const PATH='Versions/Version3_0/demoFixtures/'+DATASET_ID;
export const manageV3DemoData=onCall({region:'asia-southeast1',enforceAppCheck:true},async request=>{
 const user=request.auth;
 if(!user)throw new HttpsError('unauthenticated','Sign in required');
 if(user.token.email_verified!==true||user.token.csupplyV3SuperAdmin!==true||user.token.firebase?.sign_in_provider==='anonymous')
   throw new HttpsError('permission-denied','Verified V3 Super Admin required');
 const {action,confirm}=request.data||{};
 if(!['status','seed','delete'].includes(action))throw new HttpsError('invalid-argument','Unsupported demo-data action');
 if(action!=='status'&&confirm!==DATASET_ID)throw new HttpsError('invalid-argument','Dataset confirmation does not match');
 const db=getDatabase();
 const node=db.ref(PATH);
 if(action==='status'){
   const existing=(await node.get()).val();
   if(existing===null)return {exists:false,datasetId:DATASET_ID,path:'/'+PATH};
   if(!validateDemoMarker(existing))return {exists:true,validMarker:false,datasetId:DATASET_ID,path:'/'+PATH};
   return {exists:true,validMarker:true,datasetId:DATASET_ID,path:'/'+PATH,counts:summarizeDemoDataset(existing)};
 }
 let result;
 if(action==='seed'){
   result=await node.transaction(current=>current===null
      ?{...V3_DEMO_FIXTURE,_meta:{...V3_DEMO_FIXTURE._meta,seededAt:Date.now(),seededBy:user.uid}}:undefined,undefined,false);
   if(!result.committed)throw new HttpsError('already-exists','Demo dataset exists. Delete it explicitly before populating again.');
 }else{
   result=await node.transaction(current=>validateDemoMarker(current)?null:undefined,undefined,false);
   if(!result.committed)throw new HttpsError('failed-precondition','Demo data was absent or its safety marker did not match. Nothing deleted.');
 }
 const now=Date.now();
 try{await db.ref('Versions/Version3_0/roleAudit').push().set({
  operation:action==='seed'?'seedDemoData':'deleteDemoData',actorUid:user.uid,
  datasetId:DATASET_ID,at:now,scope:PATH
 })}catch(err){console.error('Demo-data audit persistence failed',err);throw new HttpsError('internal','Action executed but audit could not be saved. Refresh status before retrying.');}
 return {ok:true,action,datasetId:DATASET_ID,path:'/'+PATH,counts:action==='seed'?summarizeDemoDataset(V3_DEMO_FIXTURE):undefined};
});