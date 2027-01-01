import test from 'node:test';import assert from 'node:assert/strict';
import {priceForCustomer,priceOrder,nextInvoiceStatus,allowedTransition,sanitizePolicy} from './v3-commerce-domain.js';
const products={helmet:{id:'helmet',name:'Helmet',mrp:100,salePrice:95,active:true},gloves:{id:'gloves',name:'Gloves',mrp:100,active:true}};
test('MRP 100, sale 95, customer 15 percent = 80.75',()=>assert.equal(priceForCustomer(products.helmet,{defaultDiscountPercent:15}).unitPrice,80.75));
test('product-specific customer rate overrides global customer rate',()=>assert.equal(priceForCustomer(products.helmet,{defaultDiscountPercent:15,productDiscounts:{helmet:10}}).unitPrice,85.5));
test('order totals and quantities are recomputed from catalog on server',()=>assert.equal(priceOrder([{productId:'helmet',quantity:2}],products,{defaultDiscountPercent:15}).subtotal,161.5));
test('invalid discounts, quantities, sale above MRP are rejected',()=>{assert.throws(()=>sanitizePolicy({defaultDiscountPercent:101}));assert.throws(()=>priceOrder([{productId:'helmet',quantity:-1}],products));assert.throws(()=>priceForCustomer({...products.helmet,salePrice:101}));});
test('partial and full payment reconciliation cannot overpay',()=>{const invoice={total:500,receivedPaise:0};const a=nextInvoiceStatus(invoice,20000);assert.equal(a.balance,300);assert.equal(a.status,'partially_paid');const b=nextInvoiceStatus({...invoice,receivedPaise:a.receivedPaise},30000);assert.equal(b.status,'paid');assert.throws(()=>nextInvoiceStatus(invoice,50001));});
test('PI approval and invoice issuance follow explicit lifecycle',()=>{assert.equal(allowedTransition('pi','issued','approved'),true);assert.equal(allowedTransition('pi','draft','approved'),false);assert.equal(allowedTransition('invoice','draft','paid'),false);});
