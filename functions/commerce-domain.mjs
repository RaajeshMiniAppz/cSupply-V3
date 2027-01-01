// Pure shared pricing and workflow rules. All amounts are integer paise to avoid FP drift.
export const ROLES=Object.freeze(['customer','tenantStaff','tenantAdmin','cAdmin']);
export const ID=/^[A-Za-z0-9_-]{1,96}$/;
export const isId=x=>typeof x==='string'&&ID.test(x);
export function validateText(value,max=120,min=1){if(typeof value!=='string'||value.trim().length<min||value.trim().length>max)throw Error(`Text must contain ${min}–${max} characters`);return value.trim();}
export function percentage(n){if(!Number.isFinite(n)||n<0||n>100)throw Error('Discount must be between 0 and 100');return n;}
export function money(n){if(typeof n!=='number'||!Number.isFinite(n)||n<0||n>1e9)throw Error('Amount must be non-negative and finite');return Math.round(n*100);}
export const fromPaise=n=>Math.round(n)/100;
export function priceForCustomer(product,policy={}){
 const mrp=money(product.mrp),sale=product.salePrice===undefined?mrp:money(product.salePrice);
 if(sale>mrp)throw Error('Sale price cannot exceed MRP');
 const productDiscount=policy.productDiscounts?.[product.id];
 const discountPercent=percentage(productDiscount===undefined?Number(policy.defaultDiscountPercent||0):Number(productDiscount));
 const customerDiscount=Math.round(sale*discountPercent/100);
 const final=Math.max(0,sale-customerDiscount);
 return {mrp:fromPaise(mrp),salePrice:fromPaise(sale),productPromotion:fromPaise(mrp-sale),customerDiscountPercent:discountPercent,customerDiscount:fromPaise(customerDiscount),unitPrice:fromPaise(final)};
}
export function priceOrder(lines,products,policy={}){
 if(!Array.isArray(lines)||lines.length<1||lines.length>100)throw Error('Order needs 1–100 items');
 let total=0, taxTotal=0;const breakdown=[],seen=new Set();
 for(const line of lines){if(!isId(line.productId)||!Number.isInteger(line.quantity)||line.quantity<1||line.quantity>10000)throw Error('Invalid order line');
  if(seen.has(line.productId))throw Error('Duplicate product in order');seen.add(line.productId);
  const product=products[line.productId];if(!product||product.active!==true)throw Error(`Product ${line.productId} is unavailable`);
  const price=priceForCustomer({...product,id:line.productId},policy);const amount=money(price.unitPrice)*line.quantity;total+=amount;if(!Number.isSafeInteger(total)||total>1e13)throw Error('Order total exceeds safe financial limit');const lineTax=Math.round(amount*percentage(Number(product.taxPercent||0))/100);taxTotal+=lineTax;if(!Number.isSafeInteger(taxTotal)||total+taxTotal>1e13)throw Error('Order tax exceeds safe financial limit');
  breakdown.push({productId:line.productId,productName:product.name,quantity:line.quantity,unitPrice:price.unitPrice,taxPercent:percentage(Number(product.taxPercent||0)),mrp:price.mrp,salePrice:price.salePrice,customerDiscountPercent:price.customerDiscountPercent,lineTax:fromPaise(lineTax),lineTotal:fromPaise(amount)});
 }
 return {lines:breakdown,subtotal:fromPaise(total),tax:fromPaise(taxTotal),total:fromPaise(total+taxTotal),currency:'INR'};
}
export function nextInvoiceStatus(invoice,amountPaise){const due=money(invoice.total);const received=(invoice.receivedPaise||0)+amountPaise;if(received>due)throw Error('Reconciliation would overpay the invoice');return {receivedPaise:received,status:received===due?'paid':received===0?'issued':'partially_paid',balance:fromPaise(due-received)};}
export function allowedTransition(kind,from,to){const flows={order:{placed:['accepted','cancelled'],accepted:['pi_prepared','cancelled'],pi_prepared:['pi_issued'],pi_issued:['pi_approved'],pi_approved:['invoiced']},pi:{draft:['issued'],issued:['approved','rejected']},invoice:{draft:['issued'],issued:['partially_paid','paid'],partially_paid:['paid']}};return Boolean(flows[kind]?.[from]?.includes(to));}
export function sanitizePolicy(obj){const defaultDiscountPercent=percentage(Number(obj.defaultDiscountPercent||0));const discounts={};for(const [k,v] of Object.entries(obj.productDiscounts||{})){if(!isId(k))throw Error('Invalid product ID');discounts[k]=percentage(Number(v));}return {defaultDiscountPercent,productDiscounts:discounts};}
