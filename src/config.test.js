import test from 'node:test';
import assert from 'node:assert/strict';
import { v3Path, V3_DATABASE } from './config.js';
import { allowedV3Path } from './firebase.js';
import { products } from './data.js';
import { normalizeCart, incrementCart, cartTotals, createDemoOrder, normalizeOrders } from './demo-domain.js';

test('all constructed V3 paths remain under isolated namespace', () => {
  assert.equal(v3Path('tenants/example/orders'), '/Versions/Version3_0/tenants/example/orders');
  assert.equal(V3_DATABASE.mode, 'local-demo');
  for (const bad of ['../', '/Versions/Version2_5', 'a/../../b', 'a.#', 'a//b']) {
    assert.throws(() => allowedV3Path('/Versions/Version3_0/' + bad));
  }
  for (const bad of ['../x', '/a', 'a.#', 'a//b']) assert.throws(() => v3Path(bad));
});
test('cart rejects unknown ids, bad quantities and over-stock requests', () => {
  assert.deepEqual(normalizeCart({ 'P-101': 4, HACK: 8, 'P-102': -1 }, products), { 'P-101': 4 });
  assert.equal(incrementCart({ 'P-104': 12 }, 'P-104', 1, products)['P-104'], 12);
  assert.deepEqual(incrementCart({ 'P-101': 1 }, 'P-101', -1, products), {});
});
test('cart totals and demo order are local, deterministic in amount and do not issue documents', () => {
  const cart = { 'P-101': 2, 'P-104': 1 };
  assert.deepEqual(cartTotals(cart, products), { count: 3, total: 5498 });
  const o = createDemoOrder(cart, products, 'Test site', new Date('2026-12-31T00:00:00Z'));
  assert.equal(o.total, 5498);
  assert.equal(o.status, 'Submitted');
  assert.equal(o.items.length, 2);
  assert.equal(o.documents[0].type, 'summary');
  assert.equal(normalizeOrders([o, { id: '../attack' }]).length, 1);
});
