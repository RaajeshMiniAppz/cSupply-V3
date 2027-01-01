import {normalizeCart, rentalPeriod} from './demo-domain.js';

/** Demo-only final check. Never replace server validation with this module. */
export function validateDemoCheckout({cart, products, rentalDates, rentalTerms, address}) {
  const clean=normalizeCart(cart,products);
  if (!Object.keys(clean).length) return {ok:false, error:'Add products to the cart before continuing.'};
  if(typeof address!=='string'||address.trim().length<8||address.trim().length>250) return {ok:false,error:'Enter a delivery location between 8 and 250 characters.'};
  for(const [id,qty] of Object.entries(clean)) {
    const item=products.find(p=>p.id===id);
    if(qty>item.stock) return {ok:false,error:`Quantity exceeds demo stock for ${item.name}.`};
    if(item.tag!=='Rental') continue;
    const dates=rentalDates?.[id];
    if(!dates?.startDate || !dates?.endDate) return {ok:false,error:`Select both rental dates for ${item.name}.`};
    try {
      const period=rentalPeriod(dates.startDate,dates.endDate,item.unit);
      if(period.periods>90) return {ok:false,error:`Rental duration exceeds 90 chargeable periods for ${item.name}.`};
      if(rentalTerms?.[id]!==period.periods) return {ok:false,error:`Rental dates for ${item.name} need recalculation. Re-select the dates.`};
    } catch(err) {return {ok:false,error:`Invalid rental dates for ${item.name}: ${err.message}`};}
  }
  return {ok:true,error:null};
}

export function routeForSearch(query) {
  const q=String(query||'').trim().toLowerCase();
  if(!q) return 'shop';
  if(/^(demo-)?(inv|pi|cinv|pfi)[-_]/i.test(q)||/invoice|bill|proforma|payment/.test(q)) return 'bills';
  if(/^(demo-)?ord[-_]/i.test(q)||/order|shipment|delivery/.test(q)) return 'orders';
  return 'shop';
}
