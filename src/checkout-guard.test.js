import test from 'node:test';
import assert from 'node:assert/strict';
import {products} from './data.js';
import {validateDemoCheckout,routeForSearch} from './checkout-guard.js';
const base={cart:{'P-104':2},products,rentalDates:{'P-104':{startDate:'2027-02-01',endDate:'2027-02-06'}},rentalTerms:{'P-104':5},address:'Main project site Chennai'};
test('complete valid rental range permits demo checkout',()=>assert.equal(validateDemoCheckout(base).ok,true));
test('incomplete or invalid rental range cannot place order',()=>{
 for(const rentalDates of [{},{'P-104':{startDate:'2027-02-01'}},{'P-104':{startDate:'2027-02-07',endDate:'2027-02-06'}}])
  assert.equal(validateDemoCheckout({...base,rentalDates}).ok,false);
});
test('rental date and stored preview terms cannot disagree',()=>assert.equal(validateDemoCheckout({...base,rentalTerms:{'P-104':1}}).ok,false));
test('address and empty cart gated',()=>{assert.equal(validateDemoCheckout({...base,address:'x'}).ok,false);assert.equal(validateDemoCheckout({...base,cart:{}}).ok,false)});
test('search recognizes orders and documents but keeps products in shop',()=>{
 assert.equal(routeForSearch('ORD-341116'),'orders');assert.equal(routeForSearch('DEMO-ORD-0001'),'orders');
 assert.equal(routeForSearch('CINV-2026-27-000002'),'bills');assert.equal(routeForSearch('portable generator'),'shop');
});
