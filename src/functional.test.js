import test from 'node:test';
import assert from 'node:assert/strict';
import { products } from './data.js';
import {normalizeRentalTerms, validateRentalTerms, rentalCartTotals, createRentalDemoOrder} from './demo-domain.js';

test('two rented generators for five days and two helmets: financial preview calculation',()=>{
 const cart={'P-104':2,'P-101':2};
 const terms={'P-104':5};
 assert.deepEqual(rentalCartTotals(cart,products,terms),{count:4,total:45998});
 const order=createRentalDemoOrder(cart,products,'Site A',terms,new Date('2026-12-31T08:00:00Z'));
 assert.equal(order.total,45998);
 assert.equal(order.items.find(i=>i.id==='P-104').duration,5);
 assert.equal(order.status,'Submitted');
 assert.deepEqual(order.documents.map(d=>d.type),['summary']);
});
test('rental terms are constrained, unknown items are discarded',()=>{
 assert.deepEqual(normalizeRentalTerms({'P-104':3,'P-101':20,'BAD':5,'P-105':-1},products),{'P-104':3});
 assert.throws(()=>validateRentalTerms({'P-104':1},products,{'P-104':0}));
 assert.throws(()=>validateRentalTerms({'P-104':1},products,{'P-104':91}));
 assert.equal(rentalCartTotals({'P-104':1},products,{}).total,4500);
});
