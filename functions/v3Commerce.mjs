/** cSupply V3.18 guided commerce: trusted callable, Firebase Admin SDK only. */
// V3 customer-context security: selected customer IDs are never trusted as proof
// of membership. context() checks the caller's tenant membership and the
// placed order transaction checks the selected customer exists and is active.

import {onCall,HttpsError} from 'firebase-functions/v2/https';
import {initializeApp,getApps} from 'firebase-admin/app';
import {getDatabase} from 'firebase-admin/database';
import {getAuth} from 'firebase-admin/auth';
import {randomUUID} from 'node:crypto';
import {isId,validateText,money,fromPaise,priceOrder,sanitizePolicy,percentage,nextInvoiceStatus} from './commerce-domain.mjs';
import {normalizeV3Customer,customerSaveDecision} from './v3-customer-record.mjs';
if(!getApps().length)initializeApp();
const ROOT='Versions/Version3_0';
const cAdmin=auth=>auth.token.email_verified===true && auth.token.csupplyV3CAdmin===true;
const roles={catalog:['tenantStaff','tenantAdmin'],settings:['tenantAdmin'],finance:['tenantAdmin'],order:['tenantStaff','tenantAdmin']};
const fail=(code,message)=>{throw new HttpsError(code,message)};
const allow=(ctx,perm)=>{if(!ctx.admin&&!roles[perm]?.includes(ctx.role))fail('permission-denied','Insufficient V3 role for this operation')};
async function context(auth,tenantId){
 if(!auth)fail('unauthenticated','Sign in required');if(!isId(tenantId))fail('invalid-argument','Invalid vendor ID');
 const db=getDatabase(),admin=cAdmin(auth);
 const membership=admin?null:(await db.ref(`${ROOT}/memberships/${auth.uid}`).get()).val();
 if(!admin){
   if(!membership||membership.active!==true||!['customer','tenantStaff','tenantAdmin'].includes(membership.role))
     fail('permission-denied','Not authorized for this vendor');
   if(membership.tenantId!==tenantId){
     if(membership.role!=='customer'||!membership.customerId)
       fail('permission-denied','Cross-vendor access denied');
     const directory=(await db.ref(ROOT+'/customerDirectory/'+membership.customerId).get()).val();
     if(!directory?.vendorIds?.[membership.tenantId]||!directory.vendorIds[tenantId])
       fail('permission-denied','Customer is not assigned to this vendor');
     const linked=(await db.ref(ROOT+'/tenants/'+tenantId+'/customers/'+membership.customerId).get()).val();
     if(!linked||linked.globalCustomerId!==membership.customerId)
       fail('permission-denied','Customer vendor assignment is invalid');
   }
 }
 const vendor=(await db.ref(`${ROOT}/tenants/${tenantId}`).get()).val();
 if(!vendor)fail('failed-precondition','Vendor not found');
 return {db,admin,role:admin?'cAdmin':membership.role,customerId:membership?.customerId||null,uid:auth.uid,tenantId,vendor};
}
function audit(ctx,action,details={}){return {action,actorUid:ctx.uid,at:Date.now(),...details};}
function safeId(id){if(!isId(id))fail('invalid-argument','Invalid record identifier');return id;}
async function createOrUpdate(ctx,collection,id,body,{createOnly=false}={}){
 safeId(id);const path=`${ROOT}/tenants/${ctx.tenantId}/${collection}/${id}`;
 const record={...body,updatedBy:ctx.uid,updatedAt:Date.now()};
 const tx=await ctx.db.ref(path).transaction(old=>
   (old?.status==='frozen'||old?.status==='archived'||(createOnly&&old!==null))
     ?undefined:{...old,...record},undefined,false);
 if(!tx.committed)fail('failed-precondition','Record already exists, is frozen, archived or cannot be updated');
 await ctx.db.ref(`${ROOT}/tenants/${ctx.tenantId}/activity`).push(audit(ctx,'upsert'+collection,{id}));
 return {ok:true,id};
}
async function ledgerTxn(ctx,requestId,action,mutate){
 safeId(requestId);const path=`${ROOT}/tenants/${ctx.tenantId}/ledger`;
 const ref=ctx.db.ref(path);const idempotentKey=action+'_'+requestId;
 let answer=null,err=null;
 const tx=await ref.transaction(current=>{
  const data=current||{orders:{},proformas:{},invoices:{},payments:{},idempotency:{},events:{}};
  if(data.idempotency?.[idempotentKey]){answer=data.idempotency[idempotentKey];return;} // replay => no changes
  try{
   const result=mutate(data);answer=result;
   data.idempotency??={};data.idempotency[idempotentKey]=result;
   data.events??={};data.events[randomUUID().replaceAll('-','')]=audit(ctx,action,{id:result.id||result.invoiceId||result.orderId||''});
   return data;
  }catch(e){err=e;return;}
 },undefined,false);
 if(err)fail('failed-precondition',err.message);
 if(!tx.committed){const existed=(await ref.child('idempotency/'+idempotentKey).get()).val();if(existed)return existed;fail('aborted','Record changed concurrently; please retry');}
 return answer;
}
function requireLedger(x,name,id){const v=x[name]?.[id];if(!v)throw Error(`${name} record not found`);return v;}
const req=x=>{if(!x||typeof x!=='object'||Array.isArray(x))fail('invalid-argument','Invalid input');return x;};
export const v3Commerce=onCall({region:'asia-southeast1',enforceAppCheck:true,timeoutSeconds:90,memory:'256MiB'},async request=>{
 const d=req(request.data),action=validateText(d.action,50);
 if(action==='saveCAdminMenuOrder'){
   if(!request.auth||!cAdmin(request.auth))fail('permission-denied','Verified V3 cAdmin required');
   const keys=["home","vendors","users","approvals","audit","supports","orders","catalog","suppliers","customers","pricing","documents","payments","reports","settings","profile"];
   const order=d.order;
   if(!Array.isArray(order)||order.length!==keys.length||
      new Set(order).size!==keys.length||
      !order.every(key=>typeof key==='string'&&keys.includes(key)))
     fail('invalid-argument','Invalid cAdmin menu arrangement');
   const db=getDatabase(),now=Date.now();
   await db.ref(ROOT+'/uiPreferences/'+request.auth.uid+'/cAdminMenu').set({
      order,updatedAt:now,updatedBy:request.auth.uid
   });
   return {ok:true,order,updatedAt:now};
 }
 if(action==='listMyCustomerVendors'){
   if(!request.auth)fail('unauthenticated','Sign in required');
   const db=getDatabase(),membership=(await db.ref(ROOT+'/memberships/'+request.auth.uid).get()).val();
   if(!membership?.active||membership.role!=='customer'||!membership.customerId||!membership.tenantId)
     fail('permission-denied','Assigned Customer role required');
   const global=(await db.ref(ROOT+'/customerDirectory/'+membership.customerId).get()).val();
   const linked=global?.vendorIds?.[membership.tenantId]?
     Object.keys(global.vendorIds):[membership.tenantId];
   const vendors={};
   for(const id of linked.slice(0,30)){
     const tenant=(await db.ref(ROOT+'/tenants/'+id).get()).val();
     if(!tenant?.customers?.[membership.customerId])continue;
     if(id!==membership.tenantId&&tenant.customers[membership.customerId].globalCustomerId!==membership.customerId)continue;
     vendors[id]={name:tenant.name||id,status:tenant.status||'pending'};
   }
   return {vendors,customerId:membership.customerId,primaryVendorId:membership.tenantId};
 }
 if(action==='getAdminWorkspace'){
   if(!request.auth||!cAdmin(request.auth))fail('permission-denied','cAdmin required');
   const db=getDatabase();
   const [profilesSnap,roleAuditSnap,tenantsSnap,menuSnap]=await Promise.all([
    db.ref(ROOT+'/profiles').get(),
    db.ref(ROOT+'/roleAudit').limitToLast(200).get(),
    db.ref(ROOT+'/tenants').get(),
    db.ref(ROOT+'/uiPreferences/'+request.auth.uid+'/cAdminMenu').get()
   ]);
   const profiles=profilesSnap.val()||{},roleAudit=roleAuditSnap.val()||{};
   const tenantRecords=Object.entries(tenantsSnap.val()||{}).slice(0,150);
   const platform={vendors:tenantRecords.length,activeVendors:0,
      orders:{},proformas:{},invoices:{},payments:{},totals:{orders:0,invoiced:0,received:0,outstanding:0},
      actionCounts:{pendingUsers:0,issuedPIs:0,draftInvoices:0,unpaidInvoices:0},
      events:{}};
   for(const [tenantId,tenant] of tenantRecords){
    if(tenant?.status==='active')platform.activeVendors++;
    const ledger=tenant?.ledger||{};
    for(const [id,o] of Object.entries(ledger.orders||{}).slice(-100)){
      platform.orders[tenantId+'_'+id]={...o,id,tenantId,vendorName:tenant.name||tenantId};
      platform.totals.orders++;
    }
    for(const [id,p] of Object.entries(ledger.proformas||{}).slice(-100)){
      platform.proformas[tenantId+'_'+id]={...p,id,tenantId,vendorName:tenant.name||tenantId};
      if(p.status==='issued')platform.actionCounts.issuedPIs++;
    }
    for(const [id,inv] of Object.entries(ledger.invoices||{}).slice(-100)){
      platform.invoices[tenantId+'_'+id]={...inv,id,tenantId,vendorName:tenant.name||tenantId};
      const total=Number(inv.total)||0;
      const received=(Number(inv.receivedPaise)||0)/100;
      platform.totals.invoiced+=total;platform.totals.received+=received;
      platform.totals.outstanding+=Math.max(0,total-received);
      if(inv.status==='draft')platform.actionCounts.draftInvoices++;
      if(['issued','partially_paid'].includes(inv.status)&&total>received)
         platform.actionCounts.unpaidInvoices++;
    }
    for(const [id,pm] of Object.entries(ledger.payments||{}).slice(-100))
      platform.payments[tenantId+'_'+id]={...pm,id,tenantId,vendorName:tenant.name||tenantId};
    for(const [id,ev] of Object.entries(ledger.events||{}).slice(-100))
      platform.events[tenantId+'_'+id]={...ev,tenantId,vendorName:tenant.name||tenantId,source:'commerce'};
   }
   platform.actionCounts.pendingUsers=Object.values(profiles).filter(p=>p?.status==='pending').length;
   // cAdmin-only Auth status, looked up server-side. Email verification cannot be
   // inferred from self-submitted RTDB profiles and must never be client-controlled.
   const verification={};
   const pending=Object.entries(profiles).filter(([,p])=>p?.status==='pending').slice(0,100);
   for(let n=0;n<pending.length;n+=100){
     const chunk=pending.slice(n,n+100);
     try{
       const result=await getAuth().getUsers(chunk.map(([uid])=>({uid})));
       for(const user of result.users)verification[user.uid]={emailVerified:user.emailVerified,disabled:user.disabled};
       for(const missing of result.notFound||[])if(missing.uid)verification[missing.uid]={missing:true};
     }catch(e){
       // Fail closed: unknown status means no verified badge or role-assignment
       // readiness claim, not a bypass of the callable's authoritative check.
       console.warn('Unable to check pending user Auth states',e.code||e.message);
     }
   }
   const audit=Object.fromEntries([
    ...Object.entries(roleAudit).map(([id,e])=>['role_'+id,{...e,source:'roles'}]),
    ...Object.entries(platform.events)
   ].sort((a,b)=>(Number(b[1].at)||0)-(Number(a[1].at)||0)).slice(0,250));
   return {profiles:Object.fromEntries(Object.entries(profiles).slice(-250)),verification,audit,platform,menuOrder:menuSnap.val()?.order||null};
 }
 if(action==='listVendors'){
   if(!request.auth||!cAdmin(request.auth))fail('permission-denied','cAdmin required');
   const data=(await getDatabase().ref(ROOT+'/tenants').get()).val()||{};
   return {vendors:Object.fromEntries(Object.entries(data).slice(0,100).map(([id,x])=>[id,{id,name:x.name,status:x.status}]))};
 }
 const ctx=await context(request.auth,d.tenantId);
 if(['suspended','frozen','archived'].includes(ctx.vendor.status)&&
   !['getWorkspace','getCustomerPreview'].includes(action))
   fail('failed-precondition','Vendor is frozen, archived or suspended; restore before making changes');
 if(action==='getWorkspace'||action==='getCustomerPreview'){
   const catalog=(await ctx.db.ref(`${ROOT}/tenants/${ctx.tenantId}/catalog`).get()).val()||{};
   const ledger=(await ctx.db.ref(`${ROOT}/tenants/${ctx.tenantId}/ledger`).get()).val()||{};
   const view=(records,limit=200)=>Object.fromEntries(Object.entries(records||{}).slice(-limit));
   if(action==='getCustomerPreview'&&!ctx.admin&&!['tenantAdmin','tenantStaff'].includes(ctx.role))fail('permission-denied','Customer context requires a V3 administrator or vendor member of this tenant');
   if(ctx.role==='customer'||action==='getCustomerPreview'){
     const customerId=action==='getCustomerPreview'?safeId(d.customerId):ctx.customerId;
     if(!customerId)fail('failed-precondition','Customer membership not assigned');
     if(action==='getCustomerPreview'){const customer=await ctx.db.ref(`${ROOT}/tenants/${ctx.tenantId}/customers/${customerId}`).get();if(!customer.exists())fail('not-found','Customer is not registered with this vendor');}
     const policy=(await ctx.db.ref(`${ROOT}/tenants/${ctx.tenantId}/customerPricing/${customerId}`).get()).val()||{};
     const visibleCatalog={};for(const [id,p] of Object.entries(catalog))if(p.active===true){
       try{visibleCatalog[id]={...p,...priceOrder([{productId:id,quantity:1}],{[id]:p},policy).lines[0]};}catch{}
     }
     const matching=(coll)=>view(Object.fromEntries(Object.entries(coll||{}).filter(([,v])=>v.customerId===customerId)));
     const orders=matching(ledger.orders),proformas=matching(ledger.proformas),invoices=matching(ledger.invoices);
     return {role:'customer',preview:action==='getCustomerPreview',tenantId:ctx.tenantId,customerId,catalog:visibleCatalog,orders,proformas,invoices,payments:{},suppliers:{},customers:{},pricing:{}};
   }
   const allProfiles=ctx.role==='tenantAdmin'?(await ctx.db.ref(ROOT+'/profiles').get()).val()||{}:{};
   const pendingProfiles=Object.fromEntries(Object.entries(allProfiles).filter(([,p])=>p.status==='pending'&&String(p.requestedVendor||'').trim().toLowerCase()===String(ctx.vendor.name||'').trim().toLowerCase()).slice(0,100));
   return {role:ctx.role,tenantId:ctx.tenantId,pendingProfiles,catalog:view(catalog),suppliers:view((await ctx.db.ref(`${ROOT}/tenants/${ctx.tenantId}/suppliers`).get()).val()),customers:view((await ctx.db.ref(`${ROOT}/tenants/${ctx.tenantId}/customers`).get()).val()),pricing:ctx.role==='tenantAdmin'||ctx.admin?view((await ctx.db.ref(`${ROOT}/tenants/${ctx.tenantId}/customerPricing`).get()).val()):{},orders:view(ledger.orders),proformas:view(ledger.proformas),invoices:view(ledger.invoices),payments:ctx.role==='tenantAdmin'||ctx.admin?view(ledger.payments):{},settings:view((await ctx.db.ref(`${ROOT}/tenants/${ctx.tenantId}/settings`).get()).val())};
 }
 if(action==='saveSupplier'){
  allow(ctx,'catalog');const supplierId=safeId(d.id||randomUUID().replaceAll('-',''));
  const name=validateText(d.name,160),email=d.email?validateText(d.email,160):'';
  const phone=String(d.phone||'').trim();
  if(phone.length>30||(phone&&!/^\+?[0-9 ()-]{7,30}$/.test(phone)))fail('invalid-argument','Invalid supplier phone');
  return createOrUpdate(ctx,'suppliers',supplierId,{id:supplierId,name,email,phone,status:d.status==='inactive'?'inactive':'active'});
 }
 if(action==='saveProduct'){
  allow(ctx,'catalog');const id=safeId(d.id||randomUUID().replaceAll('-',''));
  const mrp=fromPaise(money(Number(d.mrp))),salePrice=fromPaise(money(Number(d.salePrice??d.mrp)));
  if(salePrice>mrp)fail('invalid-argument','Discounted price must not exceed MRP');
  const taxPercent=percentage(Number(d.taxPercent??0));
  const supplierId=d.supplierId?String(d.supplierId):'';
  if(supplierId){safeId(supplierId);const supplier=await ctx.db.ref(`${ROOT}/tenants/${ctx.tenantId}/suppliers/${supplierId}`).get();if(!supplier.exists()||supplier.val()?.status!=='active')fail('invalid-argument','Select an active supplier');}
  return createOrUpdate(ctx,'catalog',id,{id,name:validateText(d.name,160),category:validateText(d.category||'General',80),description:String(d.description||'').slice(0,500),unit:validateText(d.unit||'piece',30),mrp,salePrice,taxPercent,supplierId,active:d.active!==false,stock:Number.isInteger(d.stock)&&d.stock>=0?d.stock:0});
 }
 if(action==='saveCustomer'){
  allow(ctx,'settings');
  const id=safeId(d.id||randomUUID().replaceAll('-',''));
  let fields;
  try{
    const prior=(await ctx.db.ref(`${ROOT}/tenants/${ctx.tenantId}/customers/${id}`).get()).val();
    fields=normalizeV3Customer(d,{allowBlankName:Boolean(prior)});
    if(!fields.name&&prior?.name)fields.name=prior.name;
  }catch(e){fail('invalid-argument',e.message)}
  // RTDB transactions may initially see null regardless of a preceding read.
  // Using the customer child allows that initial state to be treated as a create
  // candidate; Firebase safely retries against the actual server value on conflict.
  // The customer record and its per-record audit trail commit atomically.
  const at=Date.now(),eventId=randomUUID().replaceAll('-','');
  const recordRef=ctx.db.ref(`${ROOT}/tenants/${ctx.tenantId}/customers/${id}`);
  let rejection=null,operation='createCustomer';
  const tx=await recordRef.transaction(existing=>{
    rejection=null;
    let updated;
    try{updated=customerSaveDecision(existing,fields)}
    catch(e){rejection=e.message;return}
    operation=existing?'editCustomer':'createCustomer';
    return {...updated,id,createdAt:existing?.createdAt||at,
      createdBy:existing?.createdBy||ctx.uid,updatedAt:at,updatedBy:ctx.uid,
      history:{...(existing?.history||{}),[eventId]:{
        operation,actorUid:ctx.uid,tenantId:ctx.tenantId,customerId:id,at
      }}
    };
  },undefined,false);
  if(!tx.committed)fail('failed-precondition',rejection||'Customer change was not committed; refresh and retry');
  const saved=tx.snapshot.val();
  if(!saved||saved.name!==fields.name||!saved.history?.[eventId])
    fail('internal','Customer save could not be verified');
  // This is a read-only projection of the already-committed per-customer audit.
  // Failure cannot make a committed customer save appear unsuccessful.
  const event=saved.history[eventId];
  try{
    await ctx.db.ref(`${ROOT}/tenants/${ctx.tenantId}`).update({
      ['activity/'+eventId]:event,
      ['ledger/events/'+eventId]:{...event,action:event.operation,id,customerId:id}
    });
  }catch(e){console.error('V3 customer saved; aggregate audit projection could not be updated',e.code||e.message)}
  return {ok:true,id,tenantId:ctx.tenantId,status:saved.status};
 }
 if(action==='savePricing'){
  allow(ctx,'settings');const customerId=safeId(d.customerId);
  const cust=await ctx.db.ref(`${ROOT}/tenants/${ctx.tenantId}/customers/${customerId}`).get();if(!cust.exists()||cust.val()?.status!=='active')fail('failed-precondition','Customer must be active before changing special prices');
  const policy=sanitizePolicy({defaultDiscountPercent:Number(d.defaultDiscountPercent||0),productDiscounts:d.productDiscounts||{}});
  const catalog=(await ctx.db.ref(`${ROOT}/tenants/${ctx.tenantId}/catalog`).get()).val()||{};
  for(const id of Object.keys(policy.productDiscounts))if(!catalog[id])fail('invalid-argument','Unknown product '+id);
  return createOrUpdate(ctx,'customerPricing',customerId,{...policy,customerId});
 }
 if(action==='configureTax'){
  allow(ctx,'finance');return createOrUpdate(ctx,'settings','invoice',{taxConfigured:true,taxMode:'product',currency:'INR',invoicePrefix:validateText(d.invoicePrefix||'INV',12)});
 }
 if(action==='placeOrder'){
  if(ctx.vendor.status!=='active')fail('failed-precondition','Vendor must be activated before receiving orders');
  const onBehalf=ctx.admin||['tenantAdmin','tenantStaff'].includes(ctx.role);
  if(ctx.role!=='customer'&&!onBehalf)fail('permission-denied','Customer or authorized vendor account required');
  const customerId=onBehalf?safeId(d.customerId):ctx.customerId;
  if(!customerId)fail('failed-precondition','Customer account not assigned');
  const actor=onBehalf?await getAuth().getUser(ctx.uid):null;
  const doneBy=onBehalf?{uid:ctx.uid,name:String(actor.displayName||actor.email||'Authorized user').slice(0,120),role:ctx.role}:null;
  const orderId=randomUUID().replaceAll('-',''),requestId=safeId(d.requestId),idempotencyKey='placeOrder_'+requestId;
  let error;
  // One V3 tenant transaction reserves stock AND records the order atomically.
  // Concurrency is serialized per tenant for this first release; partition ledgers at scale.
  const root=ctx.db.ref(`${ROOT}/tenants/${ctx.tenantId}`);
  const tx=await root.transaction(v=>{
   if(!v)return;
   v.ledger??={orders:{},proformas:{},invoices:{},payments:{},idempotency:{},events:{}};
   if(v.ledger.idempotency?.[idempotencyKey])return;
   try{
    if(v.customers?.[customerId]?.status!=='active')throw Error('Customer is not active');
    const priced=priceOrder(d.lines,v.catalog||{},v.customerPricing?.[customerId]||{});
    for(const line of d.lines){const product=v.catalog[line.productId];if(!Number.isInteger(product.stock)||product.stock<line.quantity)throw Error('Insufficient stock for '+line.productId);product.stock-=line.quantity;}
    const response={ok:true,id:orderId,orderId,status:'placed',total:priced.total};
    v.ledger.orders[orderId]={id:orderId,tenantId:ctx.tenantId,customerId,customerUid:onBehalf?null:ctx.uid,status:'placed',...priced,createdAt:Date.now(),createdBy:ctx.uid,...(onBehalf?{placedOnBehalf:true,doneBy,approvalSource:'staff_assisted'}: {})};
    v.ledger.idempotency??={};v.ledger.idempotency[idempotencyKey]=response;
    v.ledger.events??={};v.ledger.events[orderId]=audit(ctx,onBehalf?'placeOrderOnBehalf':'placeOrder',{id:orderId,customerId,...(onBehalf?{doneBy}: {})});
    return v;
   }catch(e){error=e;return;}
  },undefined,false);
  if(error)fail('failed-precondition',error.message);
  if(!tx.committed){const previous=(await ctx.db.ref(`${ROOT}/tenants/${ctx.tenantId}/ledger/idempotency/${idempotencyKey}`).get()).val();if(previous)return previous;fail('aborted','Order could not be committed; retry');}
  return tx.snapshot.val().ledger.idempotency[idempotencyKey];
 }
 if(action==='updateOrder'||action==='cancelOrder'){
  allow(ctx,'order');const orderId=safeId(d.orderId),requestId=safeId(d.requestId),reason=validateText(d.reason,500,10);
  const key=action+'_'+requestId,root=ctx.db.ref(`${ROOT}/tenants/${ctx.tenantId}`),now=Date.now();let error;
  const tx=await root.transaction(t=>{
    if(!t)return;
    t.ledger??={};t.ledger.idempotency??={};if(t.ledger.idempotency[key])return;
    try{
      const o=t.ledger.orders?.[orderId];if(!o)throw Error('Order not found');
      if(!['placed','accepted'].includes(o.status))throw Error('Order cannot be changed after PI preparation');
      let result;
      if(action==='cancelOrder'){
        for(const l of o.lines){const product=t.catalog?.[l.productId];if(product)product.stock=(Number(product.stock)||0)+l.quantity;}
        o.status='cancelled';o.cancelledBy=ctx.uid;o.cancelledAt=now;o.cancelReason=reason;
        result={ok:true,orderId,status:'cancelled'};
      }else{
        const adjusted=priceOrder(d.lines,t.catalog||{},t.customerPricing?.[o.customerId]||{});
        const previously=Object.fromEntries(o.lines.map(l=>[l.productId,l.quantity]));
        const quantities=Object.fromEntries(d.lines.map(l=>[l.productId,l.quantity]));
        for(const [id,qty] of Object.entries(quantities)){
          const product=t.catalog[id];const prior=previously[id]||0;
          if(!Number.isInteger(product.stock)||product.stock+prior<qty)throw Error('Insufficient stock for '+id);
        }
        for(const [id,prior] of Object.entries(previously))if(t.catalog[id])t.catalog[id].stock+=prior;
        for(const [id,qty] of Object.entries(quantities))t.catalog[id].stock-=qty;
        o.revisions??=[];o.revisions.push({at:now,actorUid:ctx.uid,reason,priorTotal:o.total});
        o.lines=adjusted.lines;o.subtotal=adjusted.subtotal;o.tax=adjusted.tax;o.total=adjusted.total;
        result={ok:true,orderId,status:o.status,total:o.total};
      }
      t.ledger.idempotency[key]=result;t.ledger.events??={};t.ledger.events[randomUUID().replaceAll('-','')]=audit(ctx,action,{id:orderId,reason});return t;
    }catch(e){error=e;return;}
  },undefined,false);
  if(error)fail('failed-precondition',error.message);
  if(!tx.committed){const prior=(await root.child('ledger/idempotency/'+key).get()).val();if(prior)return prior;fail('aborted','Concurrent order change; retry');}
  return tx.snapshot.val().ledger.idempotency[key];
 }
 if(action==='acceptOrder'){
  allow(ctx,'order');const orderId=safeId(d.orderId);
  return ledgerTxn(ctx,d.requestId,action,l=>{const o=requireLedger(l,'orders',orderId);if(o.status!=='placed')throw Error('Only placed orders can be accepted');o.status='accepted';o.acceptedAt=Date.now();return {ok:true,orderId,status:o.status};});
 }
 if(action==='draftPI'){
  allow(ctx,'order');const orderId=safeId(d.orderId),piId=randomUUID().replaceAll('-','');
  return ledgerTxn(ctx,d.requestId,action,l=>{const o=requireLedger(l,'orders',orderId);if(o.status!=='accepted')throw Error('Accept the order first');
   l.proformas??={};l.proformas[piId]={id:piId,orderId,customerId:o.customerId,total:o.total,subtotal:o.subtotal,tax:o.tax,lines:o.lines,status:'draft',currency:'INR',createdAt:Date.now()};o.status='pi_prepared';o.piId=piId;
   return {ok:true,piId,id:piId,status:'draft'};});
 }
 if(action==='issuePI'){
  allow(ctx,'order');const piId=safeId(d.piId);const settings=(await ctx.db.ref(`${ROOT}/tenants/${ctx.tenantId}/settings/invoice`).get()).val();if(settings?.taxConfigured!==true)fail('failed-precondition','Configure invoice tax before issuing a PI');return ledgerTxn(ctx,d.requestId,action,l=>{const pi=requireLedger(l,'proformas',piId);if(pi.status!=='draft')throw Error('Only a draft PI may be issued');const o=requireLedger(l,'orders',pi.orderId);if(o.status!=='pi_prepared')throw Error('Order is not ready');pi.status='issued';pi.issuedAt=Date.now();o.status='pi_issued';return {ok:true,piId,id:piId,status:'issued'};});
 }
 if(action==='approvePI'){
  const piId=safeId(d.piId);const onBehalf=(ctx.admin||['tenantAdmin','tenantStaff'].includes(ctx.role))&&d.onBehalfCustomerId!=null;
  if(ctx.role!=='customer'&&!onBehalf)fail('permission-denied','Customer or authorized vendor member required');
  const customerId=onBehalf?safeId(d.onBehalfCustomerId):ctx.customerId;
  const actor=onBehalf?await getAuth().getUser(ctx.uid):null;
  const doneBy=onBehalf?{uid:ctx.uid,name:String(actor.displayName||actor.email||'Authorized user').slice(0,120),role:ctx.role}:null;
  return ledgerTxn(ctx,d.requestId,action,l=>{const pi=requireLedger(l,'proformas',piId);if(pi.customerId!==customerId)throw Error('PI does not belong to authorized customer');if(pi.status!=='issued')throw Error('PI must be issued first');pi.status='approved';pi.approvedAt=Date.now();pi.approvedBy=ctx.uid;
   if(onBehalf){pi.approvedOnBehalf=true;pi.doneBy=doneBy;pi.approvalSource='staff_assisted';}
   const o=requireLedger(l,'orders',pi.orderId);o.status='pi_approved';if(onBehalf){l.events??={};l.events[randomUUID().replaceAll('-','')]=audit(ctx,'approvePIOnBehalf',{id:piId,customerId,doneBy});}return {ok:true,piId,id:piId,status:'approved'};});
 }
 if(action==='draftInvoice'){
  allow(ctx,'order');const piId=safeId(d.piId),invoiceId=randomUUID().replaceAll('-','');
  return ledgerTxn(ctx,d.requestId,action,l=>{const pi=requireLedger(l,'proformas',piId);if(pi.status!=='approved')throw Error('Customer PI approval required');const o=requireLedger(l,'orders',pi.orderId);if(o.invoiceId)throw Error('Invoice already exists for this order');
    // Tax is taken from the product snapshot; no unilateral edits after PI approval.
    const subtotal=money(pi.subtotal);const taxes=money(pi.tax);
    l.invoices??={};l.invoices[invoiceId]={id:invoiceId,piId,orderId:pi.orderId,customerId:pi.customerId,lines:pi.lines,subtotal:fromPaise(subtotal),tax:fromPaise(taxes),total:fromPaise(subtotal+taxes),receivedPaise:0,status:'draft',currency:'INR',createdAt:Date.now()};
    o.invoiceId=invoiceId;o.status='invoiced';return {ok:true,id:invoiceId,invoiceId,status:'draft',total:fromPaise(subtotal+taxes)};});
 }
 if(action==='issueInvoice'){
  allow(ctx,'finance');const invoiceId=safeId(d.invoiceId);
  const tax=(await ctx.db.ref(`${ROOT}/tenants/${ctx.tenantId}/settings/invoice`).get()).val();if(tax?.taxConfigured!==true)fail('failed-precondition','Configure and verify tax settings before issuing an invoice');
  return ledgerTxn(ctx,d.requestId,action,l=>{const i=requireLedger(l,'invoices',invoiceId);if(i.status!=='draft')throw Error('Only a draft invoice can be issued');i.status='issued';i.issuedAt=Date.now();i.issuedBy=ctx.uid;i.reference='INV-'+ctx.tenantId+'-'+invoiceId.slice(0,8).toUpperCase();return {ok:true,id:invoiceId,invoiceId,status:'issued',reference:i.reference};});
 }
 if(action==='reconcilePayment'){
  allow(ctx,'finance');const invoiceId=safeId(d.invoiceId);const amountPaise=money(Number(d.amount));if(amountPaise<=0)fail('invalid-argument','Payment amount must be positive');
  const bankReference=validateText(d.bankReference,100,4).replace(/\s+/g,'').toUpperCase(),receivedAt=validateText(d.receivedAt,35,8);if(Number.isNaN(Date.parse(receivedAt)))fail('invalid-argument','Invalid payment date');
  const paymentId=randomUUID().replaceAll('-','');
  return ledgerTxn(ctx,d.requestId,action,l=>{const i=requireLedger(l,'invoices',invoiceId);if(!['issued','partially_paid'].includes(i.status))throw Error('Only an issued invoice accepts reconciliation');
    const existing=Object.values(l.payments||{}).find(p=>p.bankReference===bankReference);if(existing)throw Error('Bank reference already reconciled');
    const n=nextInvoiceStatus(i,amountPaise);i.receivedPaise=n.receivedPaise;i.status=n.status;
    l.payments??={};l.payments[paymentId]={id:paymentId,invoiceId,amount:fromPaise(amountPaise),bankReference,receivedAt,reconciledBy:ctx.uid,reconciledAt:Date.now(),verificationMethod:'manual_bank_statement',status:'reconciled'};
    return {ok:true,id:paymentId,paymentId,invoiceId,balance:n.balance,status:n.status};});
 }
 fail('invalid-argument','Unsupported V3 operation');
});
