import test from 'node:test';
import assert from 'node:assert/strict';
import {DATASET_ID,V3_DEMO_FIXTURE,validateDemoMarker,summarizeDemoDataset} from '../functions/v3-demo-fixture.mjs';
test('V3 demo dataset has a specific immutable removal boundary',()=>{
 assert.equal(DATASET_ID,'v3-demo-20270101');
 assert.ok(validateDemoMarker(V3_DEMO_FIXTURE));
 assert.equal(validateDemoMarker(null),false);
 assert.equal(validateDemoMarker({...V3_DEMO_FIXTURE,_meta:{...V3_DEMO_FIXTURE._meta,isDemo:false}}),false);
 assert.equal(validateDemoMarker({...V3_DEMO_FIXTURE,_meta:{...V3_DEMO_FIXTURE._meta,datasetId:'real-orders'}}),false);
});
test('Demo counts are explicit and no Auth users or memberships are provisioned',()=>{
 assert.deepEqual(summarizeDemoDataset(V3_DEMO_FIXTURE),{vendors:2,customers:1,orders:2,documents:1,products:5});
 assert.equal('memberships' in V3_DEMO_FIXTURE,false);
 assert.equal('profiles' in V3_DEMO_FIXTURE,false);
});
