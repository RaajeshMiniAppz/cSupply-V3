/**
 * Read-only integrity audit for cSupply V3.
 * Prints aggregate counts and problem categories, NEVER personal data/identifiers.
 */
import {initializeApp,applicationDefault,deleteApp} from 'firebase-admin/app';
import {getDatabase} from 'firebase-admin/database';
const root='Versions/Version3_0';
const dbUrl='https://csupply-fb75b-default-rtdb.asia-southeast1.firebasedatabase.app';
if(!process.env.GOOGLE_APPLICATION_CREDENTIALS)throw Error('Trusted Google credentials required');
const app=initializeApp({credential:applicationDefault(),projectId:'csupply-fb75b',databaseURL:dbUrl});
const db=getDatabase();
const [tenant,mem,profile,roleAudit,demo]=await Promise.all([
 db.ref(root+'/tenants').get(),
 db.ref(root+'/memberships').get(),
 db.ref(root+'/profiles').get(),
 db.ref(root+'/roleAudit').limitToLast(300).get(),
 db.ref(root+'/demoFixtures').get()
]);
const vendors=tenant.val()||{},memberships=mem.val()||{},profiles=profile.val()||{};
const summary={
 project:'csupply-fb75b',namespace:'/'+root,readOnly:true,
 vendors:0,activeVendors:0,pendingVendors:0,suspendedVendors:0,
 profiles:Object.keys(profiles).length,pendingProfiles:0,
 memberships:Object.keys(memberships).length,roles:{},
 catalogs:0,suppliers:0,customers:0,pricingPolicies:0,
 orders:0,proformas:0,invoices:0,payments:0,
 invoicesIssued:0,invoicesDraft:0,amounts:{totalInvoiced:0,received:0},
 auditEntriesChecked:Object.keys(roleAudit.val()||{}).length,
 demoFixtureSubtrees:Object.keys(demo.val()||{}).length,
 findings:{
  membershipMissingTenant:0,customerMembershipMissingId:0,customerMembershipUnlinked:0,
  membershipMissingProfile:0,unknownVendorStatus:0,
  ordersWithoutCustomer:0,ordersWithBadAmount:0,
  invoicesWithBadTotals:0,invoicesOverpaid:0,
  issuedPIWithoutOrder:0,missingVendorDetails:0
 }
};
const keys=o=>Object.keys(o||{}),values=o=>Object.values(o||{});
for(const p of values(profiles))if(p?.status==='pending')summary.pendingProfiles++;
for(const m of values(memberships)){
 const role=m?.role||'unassigned';summary.roles[role]=(summary.roles[role]||0)+1;
 if(role==='cAdmin')continue;
 const t=vendors[m?.tenantId||''];
 if(!t)summary.findings.membershipMissingTenant++;
 if(role==='customer'){
  if(!m.customerId)summary.findings.customerMembershipMissingId++;
  else if(!t?.customers?.[m.customerId])summary.findings.customerMembershipUnlinked++;
 }
}
for(const [id,m] of Object.entries(memberships)){
 if(m?.role==='cAdmin')continue;
 if(!profiles[id])summary.findings.membershipMissingProfile++;
}
for(const [id,v] of Object.entries(vendors)){
 summary.vendors++;
 if(v?.status==='active')summary.activeVendors++;
 else if(v?.status==='pending')summary.pendingVendors++;
 else if(v?.status==='suspended')summary.suspendedVendors++;
 else summary.findings.unknownVendorStatus++;
 summary.catalogs+=keys(v.catalog).length;
 summary.suppliers+=keys(v.suppliers).length;
 summary.customers+=keys(v.customers).length;
 summary.pricingPolicies+=keys(v.customerPricing).length;
 if(!v?.name)summary.findings.missingVendorDetails++;
 const ledger=v.ledger||{};
 summary.orders+=keys(ledger.orders).length;
 summary.proformas+=keys(ledger.proformas).length;
 summary.invoices+=keys(ledger.invoices).length;
 summary.payments+=keys(ledger.payments).length;
 for(const o of values(ledger.orders)){
  if(!o?.customerId||!v.customers?.[o.customerId])summary.findings.ordersWithoutCustomer++;
  if(!Number.isFinite(Number(o?.total))||Number(o?.total)<0)summary.findings.ordersWithBadAmount++;
 }
 for(const p of values(ledger.proformas))
  if(p?.status==='issued'&&!ledger.orders?.[p.orderId])summary.findings.issuedPIWithoutOrder++;
 for(const inv of values(ledger.invoices)){
  if(inv?.status==='issued'||inv?.status==='partially_paid'||inv?.status==='paid')summary.invoicesIssued++;
  else if(inv?.status==='draft')summary.invoicesDraft++;
  const total=Number(inv?.total),subtotal=Number(inv?.subtotal),tax=Number(inv?.tax),received=Number(inv?.receivedPaise||0)/100;
  if(!Number.isFinite(total)||!Number.isFinite(subtotal)||!Number.isFinite(tax)||Math.abs(total-subtotal-tax)>0.011)
    summary.findings.invoicesWithBadTotals++;
  if(Number.isFinite(total)&&received>total+0.011)summary.findings.invoicesOverpaid++;
  if(Number.isFinite(total))summary.amounts.totalInvoiced+=total;
  if(Number.isFinite(received))summary.amounts.received+=received;
 }
}
summary.dataIntegrityFlags=Object.values(summary.findings).reduce((a,b)=>a+b,0);
console.log(JSON.stringify(summary,null,2));
await deleteApp(app); // Release open RTDB connection so the read-only CI job exits.
// Read-only audit completed even if findings require manual remediation.
// No financial records, customer PII, PAN, GSTIN or IDs are printed.
