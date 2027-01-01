// Only local prototype data. No Firebase or payment side effects.
export function normalizeCart(value, products) {
  const known = new Map(products.map(p => [p.id, p]));
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const clean = {};
  for (const [id, qty] of Object.entries(value)) {
    if (!known.has(id) || !Number.isSafeInteger(qty) || qty < 1) continue;
    clean[id] = Math.min(qty, 99, known.get(id).stock);
  }
  return clean;
}
export function incrementCart(cart, id, change, products) {
  const product = products.find(p => p.id === id);
  if (!product || !Number.isSafeInteger(change)) return normalizeCart(cart, products);
  const result = normalizeCart(cart, products);
  const quantity = Math.min(product.stock, 99, Math.max(0, (result[id] || 0) + change));
  if (quantity) result[id] = quantity;
  else delete result[id];
  return result;
}
export function cartTotals(cart, products) {
  const normalized = normalizeCart(cart, products);
  return Object.entries(normalized).reduce((sum, [id, qty]) => {
    const price = products.find(p => p.id === id).price;
    return { count: sum.count + qty, total: sum.total + Math.round(price * 100) * qty / 100 };
  }, { count: 0, total: 0 });
}
export function createDemoOrder(cart, products, address, now = new Date()) {
  const normalized = normalizeCart(cart, products);
  const items = Object.entries(normalized).map(([id, quantity]) => {
    const p = products.find(p => p.id === id);
    return { id, name: p.name, quantity, unit: p.unit, rental: p.tag === 'Rental', unitPrice: p.price };
  });
  if (items.length === 0) throw new Error('Cannot create an empty order');
  if (typeof address !== 'string' || !address.trim()) throw new Error('A delivery address is required');
  return {
    id: `DEMO-${now.getTime()}-${Math.random().toString(36).slice(2, 7)}`,
    date: now.toLocaleDateString('en-GB'), status: 'Submitted', progress: 0,
    product: items[0].name, quantity: items.reduce((n, item) => n + item.quantity, 0),
    total: cartTotals(normalized, products).total,
    address: address.trim().slice(0, 250), items,
    documents: [{ name: 'Order summary', type: 'summary' }],
  };
}
export function normalizeOrders(value) {
  if (!Array.isArray(value)) return [];
  return value.filter(o => o && typeof o === 'object' && /^DEMO-[A-Za-z0-9-]{4,48}$/.test(o.id || '')
    && Number.isFinite(o.total) && o.total >= 0 && o.total <= 1e9 && Array.isArray(o.documents)
    && typeof o.product === 'string' && o.product.length <= 150 && Number.isSafeInteger(o.quantity) && o.quantity >= 0
    && typeof o.date === 'string' && typeof o.status === 'string' && Number.isInteger(o.progress) && o.progress >= 0 && o.progress <= 4)
    .slice(0, 150).map(o => ({...o, documents: o.documents.filter(d=>d && typeof d.name==='string' && typeof d.type==='string').slice(0,20)}));
}

// Rental terms are independent from unit quantities (e.g. 2 generators for 5 days).
// These local preview calculations are never authoritative invoices or booking confirmations.
export function normalizeRentalTerms(value, products) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const result = {};
  for (const p of products) {
    if (p.tag !== 'Rental') continue;
    const n = value[p.id];
    if (Number.isSafeInteger(n) && n >= 1 && n <= 90) result[p.id] = n;
  }
  return result;
}
export function validateRentalTerms(cart, products, terms = {}) {
  const clean = normalizeCart(cart, products);
  for (const id of Object.keys(clean)) {
    const product = products.find(p => p.id === id);
    if (product.tag === 'Rental' && terms[id] !== undefined && (!Number.isSafeInteger(terms[id]) || terms[id] < 1 || terms[id] > 90)) {
      throw new Error('Invalid rental duration for ' + id);
    }
  }
  return true;
}
export function rentalCartTotals(cart, products, terms = {}) {
  validateRentalTerms(cart, products, terms);
  const clean = normalizeCart(cart, products);
  let minor = 0, count = 0;
  for (const [id, qty] of Object.entries(clean)) {
    const p = products.find(p => p.id === id);
    const duration = p.tag === 'Rental' ? (terms[id] ?? 1) : 1;
    count += qty;
    minor += Math.round(p.price * 100) * qty * duration;
  }
  return { count, total: minor / 100 };
}
export function createRentalDemoOrder(cart, products, address, terms = {}, now = new Date()) {
  validateRentalTerms(cart, products, terms);
  const order = createDemoOrder(cart, products, address, now);
  order.items = order.items.map(item => ({ ...item, duration: item.rental ? (terms[item.id] ?? 1) : 1 }));
  order.total = rentalCartTotals(cart, products, terms).total;
  return order;
}


// Calendar-based rental intent: inclusive start date and exclusive end date.
// This is a quotation calculation, not an inventory reservation or a bill.
function parseISODate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error('Use YYYY-MM-DD rental dates');
  const millis = Date.parse(value + 'T00:00:00.000Z');
  if (!Number.isFinite(millis) || new Date(millis).toISOString().slice(0,10) !== value) throw new Error('Invalid rental date');
  return millis;
}
export function rentalPeriod(startDate, endDate, unit = 'day') {
  const start = parseISODate(startDate), end = parseISODate(endDate);
  const days = (end - start) / 86400000;
  if (!Number.isSafeInteger(days) || days < 1 || days > 365) throw new Error('Rental dates must span 1–365 days');
  if (!['day','week'].includes(unit)) throw new Error('Unsupported rental unit');
  return {startDate, endDate, days, periods: unit === 'week' ? Math.ceil(days / 7) : days, unit};
}
export function overlapRentals(a,b) {
  const left = rentalPeriod(a.startDate,a.endDate);
  const right = rentalPeriod(b.startDate,b.endDate);
  return left.startDate < right.endDate && right.startDate < left.endDate;
}
export function normalizeRentalDates(value, products) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const clean = {};
  for (const p of products.filter(x=>x.tag==='Rental')) {
    const candidate=value[p.id];
    if (!candidate) continue;
    try {
      const result=rentalPeriod(candidate.startDate,candidate.endDate,p.unit);
      clean[p.id]={startDate:result.startDate,endDate:result.endDate};
    } catch { /* Invalid old local data ignored. */ }
  }
  return clean;
}
export function deriveRentalTerms(dates, products, fallback={}) {
  const next={...normalizeRentalTerms(fallback,products)};
  for(const [id,range] of Object.entries(normalizeRentalDates(dates,products))) {
    const p=products.find(x=>x.id===id);
    const count=rentalPeriod(range.startDate,range.endDate,p.unit).periods;
    if(count>90) throw new Error('Rental exceeds 90 charge periods for '+id);
    next[id]=count;
  }
  return next;
}
export function calculateCheckout(cart,products,terms={}) {
  const result=rentalCartTotals(cart,products,terms);
  if(!Number.isSafeInteger(Math.round(result.total*100))) throw new Error('Invalid monetary calculation');
  return {...result, currency:'INR', final:false, delivery:null, tax:null, commission:null};
}
export function validateTenantId(tenantId) {
  if(typeof tenantId!=='string' || !/^[A-Za-z0-9_-]{1,64}$/.test(tenantId)) throw new Error('Invalid tenant ID');
  return tenantId;
}
