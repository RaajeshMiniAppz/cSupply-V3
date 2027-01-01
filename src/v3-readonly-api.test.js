import test from 'node:test';
import assert from 'node:assert/strict';
import {createV3ReadOnlyApi} from './v3-readonly-api.js';
import {rentalPeriod, overlapRentals, deriveRentalTerms, calculateCheckout, normalizeRentalDates} from './demo-domain.js';
import {products} from './data.js';

test('rental calendar computes exclusive return dates in days and rounded-up weeks',()=>{
  assert.equal(rentalPeriod('2027-02-01','2027-02-06').periods,5);
  assert.equal(rentalPeriod('2027-02-01','2027-02-09','week').periods,2);
  assert.throws(()=>rentalPeriod('2027-02-10','2027-02-01'));
  assert.throws(()=>rentalPeriod('2027-02-30','2027-03-03'));
  assert.throws(()=>rentalPeriod('2027-01-01','2028-02-01'));
});
test('adjacent rental bookings do not overlap, intersecting bookings do',()=>{
  assert.equal(overlapRentals({startDate:'2027-01-01',endDate:'2027-01-04'},{startDate:'2027-01-04',endDate:'2027-01-06'}),false);
  assert.equal(overlapRentals({startDate:'2027-01-01',endDate:'2027-01-05'},{startDate:'2027-01-04',endDate:'2027-01-06'}),true);
});
test('rental dates derive charges without conflating quantity and time',()=>{
  const terms=deriveRentalTerms({'P-104':{startDate:'2027-01-01',endDate:'2027-01-06'}},products);
  assert.equal(terms['P-104'],5);
  assert.equal(calculateCheckout({'P-104':2},products,terms).total,45000);
  assert.deepEqual(normalizeRentalDates({'P-104':{startDate:'invalid',endDate:'2027-01-06'}},products),{});
});
test('remote reads are blocked by default and cannot escape V3 tenant scope',async()=>{
  assert.throws(()=>createV3ReadOnlyApi(),/disabled/);
  const calls=[];
  const api=createV3ReadOnlyApi({enabled:true,getIdToken:async()=> 'longFirebaseAuthTokenForDevelopmentTestOnly', fetchImpl:async(url,options)=>{
    calls.push({url,method:options.method});return {ok:true,json:async()=>({demo:true})};
  }});
  const result=await api.readTenantResource({tenantId:'demo_vendor',collection:'catalog'});
  assert.deepEqual(result,{demo:true});
  assert.equal(calls.length,1);
  const u=new URL(calls[0].url);
  assert.equal(u.pathname,'/Versions/Version3_0/tenants/demo_vendor/catalog.json');
  assert.equal(calls[0].method,'GET');
  await assert.rejects(api.readTenantResource({tenantId:'../v1',collection:'catalog'}));
  await assert.rejects(api.readTenantResource({tenantId:'demo_vendor',collection:'admin'}));
  assert.equal(calls.length,1);
  assert.equal('writeTenantResource' in api,false);
});
