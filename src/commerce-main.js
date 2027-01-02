import {initializeApp,getApps,getApp} from 'firebase/app';
import {getAuth,onAuthStateChanged,GoogleAuthProvider,signInWithPopup,signInWithEmailAndPassword,createUserWithEmailAndPassword,signOut,sendPasswordResetEmail,sendEmailVerification,reload} from 'firebase/auth';
import {getDatabase,ref,get,set,serverTimestamp} from 'firebase/database';
import {getFunctions,httpsCallable} from 'firebase/functions';
import {initializeAppCheck,ReCaptchaEnterpriseProvider} from 'firebase/app-check';
import {firebaseConfig} from './firebase.js';
import {priceForCustomer,priceOrder} from './v3-commerce-domain.js';
import {mountV3Support} from './v3-support.js';
const ROOT='Versions/Version3_0';const app=getApps().find(a=>a.name==='csupply-v3')||initializeApp(firebaseConfig,'csupply-v3');
const auth=getAuth(app),db=getDatabase(app),functions=getFunctions(app,'asia-southeast1');
const siteKey=import.meta.env.VITE_V3_APPCHECK_SITE_KEY||'';let appCheck=false;
if(siteKey){try{initializeAppCheck(app,{provider:new ReCaptchaEnterpriseProvider(siteKey),isTokenAutoRefreshEnabled:true});appCheck=true;}catch(e){console.warn('App Check setup:',e.code||e.message);}}
const appRoot=document.getElementById('app');
let supportWidget=null;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>'₹'+Number(n||0).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
const list=x=>Object.entries(x||{}).map(([id,v])=>({id,...v}));
const uid=()=>crypto.randomUUID().replaceAll('-','');
const state={user:null,role:'guest',status:'signed-out',profile:null,tenantId:null,customerId:null,tenantChoices:{},adminData:null,workspace:null,customerChoices:{},view:'home',menu:false,loading:false,notice:'',error:'',cart:{},edit:null,editingOrder:null,previewRole:'customer',portal:'customer',vendorDetailId:null,vendorDetails:{},vendorFiles:{},vendorPreview:null,selectedPendingUid:null,selectedPendingRole:null,invitations:{},inviteRole:'customer',inviteEmail:'',cAdminMenuOrder:null,cAdminMenuLoaded:false,cAdminRearranging:false,managedUsers:[],editingUserId:null,vendorEditId:null,customerDraft:null,customerSaving:false,customerTab:'new',customerDirectory:{},customerVendorSelection:[],selectedGlobalCustomerId:null,customerErrors:[],customerLastError:null,customerAttemptId:null};
const actions=Object.freeze({customer:[['home','Home'],['shop','Shop'],['orders','My Orders'],['documents','My Bills'],['profile','Account']],vendor:[['home','Overview'],['orders','Orders'],['catalog','Products'],['suppliers','Suppliers'],['customers','Customers'],['users','Users & Roles'],['pricing','Special Prices'],['documents','PI & Invoices'],['payments','Payments'],['reports','Reports'],['settings','Settings']],cAdmin:[['home','Overview'],['vendors','Vendors'],['users','Users & Roles'],['approvals','Approvals'],['audit','Audit'],['supports','Supports'],['orders','Orders'],['catalog','Products'],['suppliers','Suppliers'],['customers','Customers'],['pricing','Special Prices'],['documents','PI & Invoices'],['payments','Payments'],['reports','Reports'],['settings','Data & Settings'],['profile','My Profile']]});
const isAdmin=()=>state.role==='cAdmin';
const vendorIdentity=()=>state.role==='tenantAdmin'||state.role==='tenantStaff';
const elevated=()=>isAdmin()||vendorIdentity();
const portalOptions=()=>isAdmin()?['cAdmin','vendor','customer']:vendorIdentity()?['vendor','customer']:['customer'];
const isAdminPortal=()=>isAdmin()&&state.portal==='cAdmin';
const isVendorContext=()=>isAdmin()&&state.portal==='vendor'&&Boolean(state.tenantId);
const isCustomerPreview=()=>elevated()&&state.portal==='customer';
const isVendor=()=>state.portal==='vendor'&&elevated();
const canEditVendor=()=>state.status==='ready'&&!!state.tenantId&&!isCustomerPreview()&&(isAdmin()||(vendorIdentity()&&state.portal==='vendor'));
const manager=()=>canEditVendor()&&(isAdmin()||state.role==='tenantAdmin');
const isCustomerContextReady=()=>state.portal==='customer'&&(!elevated()||Boolean(state.tenantId&&state.customerId));
const panel=(title,content,desc='')=>`<section class="v3-panel"><div class="v3-panel-head"><h2>${title}</h2>${desc?`<p>${desc}</p>`:''}</div>${content}</section>`;
const button=(label,action,id='',additional='')=>`<button class="v3-button" data-operation="${action}" data-id="${esc(id)}" ${additional}>${label}</button>`;
const empty=msg=>`<div class="v3-empty">${esc(msg)}</div>`;
const allowed=['rrptvs@gmail.com','raajesh@miniappz.in'];let authGeneration=0;let dataGeneration=0;
async function call(name,data){if(!state.user)throw Error('Sign in first');if(!appCheck)throw Error('Firebase App Check site key is not configured for live write operations.');const fn=httpsCallable(functions,name);const r=await fn(data);return r.data;}
async function commerce(action,payload={},tenantId=state.tenantId){if(!tenantId)throw Error('Choose a vendor first');return call('v3Commerce',{tenantId,action,requestId:uid(),...payload});}
async function refresh(){
 const generation=++dataGeneration;
 if(!state.user||!['cAdmin','customer','tenantAdmin','tenantStaff'].includes(state.role))return;
 state.loading=true;draw();
 try{
  if(isAdmin()){const [r,admin]=await Promise.all([call('v3Commerce',{action:'listVendors'}),call('v3Commerce',{action:'getAdminWorkspace'})]);if(generation!==dataGeneration)return;state.adminData=admin;
   if(!state.cAdminMenuLoaded){
     const keys=actions.cAdmin.map(([key])=>key);
     const serverOrder=admin.menuOrder;
     if(Array.isArray(serverOrder)&&new Set(serverOrder).size===serverOrder.length&&
        serverOrder.every(key=>keys.includes(key))){
       const normalized=[...serverOrder,...keys.filter(key=>!serverOrder.includes(key))];
       state.cAdminMenuOrder=normalized;
       try{localStorage.setItem('csupply-v3-menu-'+state.user.uid,JSON.stringify(normalized));}catch{}
     }
     state.cAdminMenuLoaded=true;
   }
   state.tenantChoices=r.vendors||{};
   const dir=await call('manageV3CustomerVendors',{action:'list'});
   if(generation!==dataGeneration)return;
   state.customerDirectory=dir.customers||{};
   if(state.tenantId&&!state.tenantChoices[state.tenantId]){state.tenantId=null;state.customerId=null;} /* Never silently choose another vendor for a cAdmin. */ }
  if(state.role==='customer'){
    const options=await call('v3Commerce',{action:'listMyCustomerVendors'});
    if(generation!==dataGeneration)return;
    state.tenantChoices=options.vendors||{};
    if(!state.tenantChoices[state.tenantId]){
      state.tenantId=state.tenantChoices[options.primaryVendorId]?options.primaryVendorId:Object.keys(state.tenantChoices)[0]||null;
    }
  }
  if(state.role==='cAdmin'||state.role==='tenantAdmin'){
    const invited=await call('manageV3Invitation',{action:'list',tenantId:state.tenantId||null});
    if(generation!==dataGeneration)return;
    state.invitations=invited.invitations||{};
  }else state.invitations={};
  if(isAdmin()||state.role==='tenantAdmin'){
    const users=await call('manageV3Lifecycle',{action:'listUsers',tenantId:state.tenantId||null});
    if(generation!==dataGeneration)return;state.managedUsers=users.users||[];
  }else state.managedUsers=[];
  if(state.tenantId){const w=await commerce('getWorkspace');if(generation!==dataGeneration)return;state.customerChoices=elevated()?w.customers||{}:{};if(state.customerId&&elevated()&&!state.customerChoices[state.customerId])state.customerId=null;
    if(isCustomerPreview()){
      state.workspace=state.customerId?await commerce('getCustomerPreview',{customerId:state.customerId}):null;
    }else state.workspace=w;if(generation!==dataGeneration)return;}else{state.workspace=null;state.customerChoices={};state.customerId=null;}
  state.error='';
 }catch(e){if(generation===dataGeneration){state.error=e.message;state.workspace=null;}}finally{if(generation===dataGeneration){state.loading=false;draw();}}
}
async function observe(user){const generation=++authGeneration;dataGeneration++;const stillCurrent=()=>generation===authGeneration && auth.currentUser?.uid===user?.uid;state.user=user;state.customerDraft=null;state.customerSaving=false;state.customerLastError=null;state.customerErrors=[];state.customerAttemptId=null;state.customerTab='new';state.customerDirectory={};state.customerVendorSelection=[];state.selectedGlobalCustomerId=null;state.profile=null;state.workspace=null;state.adminData=null;state.customerChoices={};state.invitations={};state.managedUsers=[];state.editingUserId=null;state.vendorEditId=null;state.cAdminMenuOrder=null;state.cAdminMenuLoaded=false;state.cAdminRearranging=false;state.inviteRole='customer';state.inviteEmail='';state.selectedPendingUid=null;state.selectedPendingRole=null;state.vendorDetailId=null;state.vendorDetails={};state.vendorFiles={};state.vendorPreview=null;state.role='guest';state.portal='customer';state.tenantId=null;state.customerId=null;state.error='';state.notice='';
 if(!user){state.status='signed-out';draw();return;}
 state.status='loading';draw();
 try{
  if(allowed.includes(String(user.email||'').toLowerCase())&&user.emailVerified){
   try{await call('ensureV3BootstrapCAdmin',{});await user.getIdToken(true);}catch(e){state.error='cAdmin activation requires the trusted Firebase bootstrap function and App Check.';}
  }
  const token=await user.getIdTokenResult();if(!stillCurrent())return;
  if(user.emailVerified&&token.claims.csupplyV3CAdmin!==true&&!allowed.includes(String(user.email||'').toLowerCase())){
    try{
      const activation=await call('acceptV3Invitation',{});
      if(!stillCurrent())return;
      if(activation?.activated)state.notice='Your V3 invitation has been activated automatically.';
    }catch(e){
      if(stillCurrent())state.error='Invitation activation unavailable: '+(e?.message||String(e));
    }
  }
  if(user.emailVerified&&token.claims.csupplyV3CAdmin===true){state.role='cAdmin';state.portal='cAdmin';state.status='ready';state.view='home';draw();await refresh();return;}
  const p=await get(ref(db,`${ROOT}/profiles/${user.uid}`));if(!stillCurrent())return;
  if(!p.exists()){state.status='profile-required';state.view='profile';draw();return;}
  state.profile=p.val();
  const m=await get(ref(db,`${ROOT}/memberships/${user.uid}`));if(!stillCurrent())return;const membership=m.val();
  if(!membership?.active||!['customer','tenantAdmin','tenantStaff'].includes(membership.role)){state.status=['frozen','archived'].includes(membership?.accessStatus)?membership.accessStatus:'pending';state.view='profile';draw();return;}
  state.role=membership.role;state.portal=membership.role==='customer'?'customer':'vendor';state.tenantId=membership.tenantId;state.customerId=membership.customerId||null;state.status='ready';state.view='home';await refresh();
 }catch(e){if(!stillCurrent())return;state.status='error';state.error=e.message;draw();}
}
onAuthStateChanged(auth,user=>{observe(user)});
function userName(){return state.profile?.displayName||state.user?.displayName||state.user?.email?.split('@')[0]||'Guest';}
function cAdminMenuOrder(){
 const keys=actions.cAdmin.map(([key])=>key),userId=state.user?.uid;
 if(!userId)return keys;
 if(!state.cAdminMenuOrder){
  try{const saved=JSON.parse(localStorage.getItem('csupply-v3-menu-'+userId)||'[]');
    state.cAdminMenuOrder=Array.isArray(saved)?[...new Set(saved.filter(key=>keys.includes(key))),...keys.filter(key=>!saved.includes(key))]:keys;
  }catch{state.cAdminMenuOrder=keys;}
 }
 return state.cAdminMenuOrder;
}
let v3MenuSaveQueue=Promise.resolve();
async function moveCAdminMenu(key,to){
 if(!isAdminPortal()||!state.user)return;
 const actorUid=state.user.uid;
 const order=cAdminMenuOrder().slice(),from=order.indexOf(key);
 if(from<0||to<0||to>=order.length||from===to)return;
 order.splice(from,1);order.splice(to,0,key);
 state.cAdminMenuOrder=order;state.cAdminMenuLoaded=true;
 try{localStorage.setItem('csupply-v3-menu-'+actorUid,JSON.stringify(order));}catch{}
 state.notice='Saving your menu arrangement…';state.error='';draw();
 const pending=order.slice();
 const save=v3MenuSaveQueue.catch(()=>{}).then(async()=>{
   if(auth.currentUser?.uid!==actorUid)throw Error('Account changed before menu could be saved');
   await call('v3Commerce',{action:'saveCAdminMenuOrder',order:pending});
 });
 v3MenuSaveQueue=save;
 try{
   await save;
   if(auth.currentUser?.uid===actorUid&&JSON.stringify(state.cAdminMenuOrder)===JSON.stringify(pending)){
     state.notice='Menu arrangement saved to your cAdmin account.';state.error='';draw();
   }
 }catch(err){
   if(auth.currentUser?.uid===actorUid){
     state.error='Menu order was saved in this browser, but account sync failed: '+(err?.message||String(err));
     state.notice='';draw();
   }
 }
}
function navItems(){
 if(isCustomerPreview())return actions.customer;
 if(isAdminPortal())return cAdminMenuOrder().map(id=>actions.cAdmin.find(([key])=>key===id)).filter(Boolean);
 if(isVendor())return state.role==='tenantStaff'?actions.vendor.filter(([key])=>!['users','pricing','payments','settings'].includes(key)):actions.vendor;
 return actions.customer;
}
function topContext(){
 if(state.status!=='ready'||!elevated())return '<div class="v3-top-context">Guided commerce workspace</div>';
 const portal='<label>Portal<select id="v3-top-portal" aria-label="Select portal">'+portalOptions().map(p=>'<option value="'+p+'" '+(state.portal===p?'selected':'')+'>'+(p==='cAdmin'?'cAdmin':p==='vendor'?'Vendor':'Customer')+'</option>').join('')+'</select></label>';
 const vendors=isAdmin()?Object.entries(state.tenantChoices||{}).map(([id,v])=>'<option value="'+esc(id)+'" '+(id===state.tenantId?'selected':'')+'>'+esc(v.name||id)+'</option>').join(''):'';
 const vendor=isAdmin()?'<label>Vendor<select id="v3-top-vendor" aria-label="Select vendor"><option value="">Choose vendor</option>'+vendors+'</select></label>':
 state.role==='customer'?'<label>Vendor<select id="v3-customer-vendor" aria-label="Select your vendor">'+
 Object.entries(state.tenantChoices||{}).map(([id,v])=>'<option value="'+esc(id)+'" '+(id===state.tenantId?'selected':'')+'>'+esc(v.name||id)+'</option>').join('')+
 '</select></label>':'<label>Vendor<select aria-label="Assigned vendor" disabled><option>'+esc(state.tenantId||'Assigned vendor')+'</option></select></label>';
 const customers=Object.entries(state.customerChoices||{}).map(([id,c])=>'<option value="'+esc(id)+'" '+(id===state.customerId?'selected':'')+'>'+esc(c.name||id)+'</option>').join('');
 const customer='<label>Customer<select id="v3-top-customer" aria-label="Select customer" '+(!state.tenantId?'disabled':'')+'><option value="">Choose customer</option>'+customers+'</select></label>';
 return '<div class="v3-top-selectors" aria-label="Portal vendor and customer context">'+portal+vendor+customer+'</div>';
}
function header(){const nav=navItems();return `<header class="v3-top"><button class="v3-logo" data-route="home"><span>c</span> cSupply <em>V3</em></button>${topContext()}<div class="v3-top-actions">${state.user?`<span class="v3-role-pill">${esc(state.role==='cAdmin'?'cAdmin':state.role==='tenantAdmin'?'Vendor Admin':state.role==='tenantStaff'?'Vendor Staff':state.role==='customer'?'Customer':'Pending')}</span>`:''}<button class="v3-profile-toggle" data-op="profile-menu" aria-label="My profile"><span class="v3-avatar">${esc(userName().slice(0,2).toUpperCase())}</span><span>My profile</span>⌄</button></div></header>${state.menu?profileMenu():''}<aside class="v3-side"><div class="v3-side-label">${isCustomerPreview()?'CUSTOMER PORTAL · ASSISTED ACTIONS':isAdminPortal()?'cADMIN':isVendor()?'VENDOR':'CUSTOMER'} PORTAL</div>
${isAdminPortal()?button(state.cAdminRearranging?'Finish arranging':'Rearrange menu','toggle-menu-arrange','','class="v3-menu-toggle"'):''}
${nav.map(([id,label],index)=>state.cAdminRearranging&&isAdminPortal()?
 `<div class="v3-nav-sort" draggable="true" data-nav-id="${id}">
 <button class="v3-nav-item ${state.view===id?'selected':''}" data-route="${id}">${esc(label)}</button>
 <button type="button" class="v3-reorder-btn" data-operation="menu-up" data-id="${id}" ${index===0?'disabled':''} aria-label="Move ${esc(label)} up">↑</button>
 <button type="button" class="v3-reorder-btn" data-operation="menu-down" data-id="${id}" ${index===nav.length-1?'disabled':''} aria-label="Move ${esc(label)} down">↓</button></div>`:
 `<button class="v3-nav-item ${state.view===id?'selected':''}" data-route="${id}">${esc(label)}</button>`).join('')}<div class="v3-side-footer"><span class="v3-dot"></span> V3.20 · Existing Firebase<br><small>${isCustomerPreview()?'Assisted actions identify who completed them':'Tenant-protected operations'}</small></div></aside><nav class="v3-mobile-nav">${nav.map(([id,label])=>`<button class="${state.view===id?'selected':''}" data-route="${id}">${esc(label)}</button>`).join('')}</nav>`;}

function profileMenu(){return `<div class="v3-profile-menu"><b>${esc(userName())}</b><span>${esc(state.user?.email||'Not signed in')}</span><span>Role: ${esc(state.role)}</span>${state.user?`<button data-route="profile">Account details</button><button data-op="logout">Sign out</button>`:loginForm()}</div>`;}
function loginForm(){return `<form id="v3-login-form" class="v3-form"><label>Email<input type="email" name="email" required autocomplete="username"></label><label>Password<input type="password" name="password" required autocomplete="current-password"></label><button type="submit" class="v3-button">Sign in</button><button type="button" class="v3-button quiet" data-op="signup">Create account</button><button class="v3-button quiet" data-op="google" type="button">Continue with Google</button><button class="v3-link" data-op="reset" type="button">Forgot password?</button></form>`;}
function profile(){const a=state.user;if(!a)return panel('Welcome to cSupply',`<p>Browse the interface and sign in from the profile menu to access your business data.</p>${loginForm()}`,'One workspace for customers, vendors and cAdmin.');
 if(state.status==='profile-required'&&!a.emailVerified)return panel('Verify your email',
 `<p>Verify ${esc(a.email)} before a pending invitation can automatically assign your vendor and role.</p>
 <div class="v3-action-row">${button('Send verification email','send-verification')}${button('I verified my email — refresh','check-verification')}</div>`,
 'Open the verification email first, then refresh your status. You do not need an administrator to enter your UID.');
 if(state.status==='profile-required')return panel('Complete your profile',`<form id="v3-onboarding" class="v3-form cols"><label>Full name<input name="displayName" value="${esc(a.displayName||'')}" required maxlength="100"></label><label>Phone<input name="phone"></label><label>Organization<input name="organization"></label><label>Requested vendor<input name="requestedVendor"></label><label>Join as<select name="accountIntent"><option value="customer">Customer</option><option value="vendor">Vendor team</option></select></label><button class="v3-button">Submit profile</button></form>`,'Your role will be assigned by an authorized administrator.');
 return panel('My profile',`${['frozen','archived'].includes(state.status)?`<div class="v3-banner warning" role="status"><strong>Your V3 access is ${esc(state.status)}.</strong><p>Contact the assigned Vendor Admin or cAdmin to restore your access. Your historical documents remain retained.</p></div>`:''}${!a.emailVerified?`<div class="v3-banner warning" role="status"><strong>Email verification required</strong><p>Verify ${esc(a.email)} before an administrator can assign your role. Check your inbox and spam folder after requesting a verification email.</p>
  <div class="v3-action-row">${button('Send verification email','send-verification')}${button('I verified my email — refresh','check-verification')}</div></div>`:''}<dl class="v3-details"><dt>Name</dt><dd>${esc(userName())}</dd><dt>Email</dt><dd>${esc(a.email)}</dd><dt>Role</dt><dd><b>${esc(state.role)}</b></dd><dt>Account</dt><dd>${esc(state.status)}</dd><dt>Vendor</dt><dd>${esc(state.tenantId||'Not assigned')}</dd></dl>${button('Sign out','logout')}`);
}
function home(){const w=state.workspace;if(state.status==='signed-out')return `<div class="v3-hero"><p>cSupply V3</p><h1>Everything your business needs, in one place.</h1><p>Shop supplies, manage vendors and track payments with clear guided steps.</p>${button('Sign in from My Profile','open-profile')}</div>${panel('Designed for everyday work','<p>Customer ordering, vendor fulfillment, and cAdmin oversight are organized in separate, role-based workspaces.</p>')}`;
 if(state.status!=='ready')return profile();
 if(isCustomerPreview()&&!state.customerId)return panel('Choose a customer','<p>Select a customer above to view their read-only Customer portal.</p>');
 if(isVendor()&&!state.tenantId)return panel('Choose a vendor','<p>Select a vendor above to view the Vendor portal.</p>');
 const cards=isVendorContext()?[['Vendor orders',list(w?.orders).length,'orders'],['Vendor products',list(w?.catalog).length,'catalog'],['Vendor customers',list(w?.customers).length,'customers'],['Vendor invoices',list(w?.invoices).length,'documents']]:isCustomerPreview()?[['Available products',list(w?.catalog).length,'shop'],['Customer orders',list(w?.orders).length,'orders'],['Customer bills',list(w?.invoices).length,'documents'] ]:isAdminPortal()?[['Vendors',Object.keys(state.tenantChoices).length,'vendors'],['Pending approvals',Number(state.adminData?.platform?.actionCounts?.pendingUsers||0),'approvals'],['Invoiced',money(state.adminData?.platform?.totals?.invoiced),'reports'],['Outstanding',money(state.adminData?.platform?.totals?.outstanding),'payments']]:isVendor()?[['Orders',list(w?.orders).length,'orders'],['Products',list(w?.catalog).length,'catalog'],['Invoices',list(w?.invoices).length,'documents'],['Payments',list(w?.payments).length,'payments']]:[['Available products',list(w?.catalog).length,'shop'],['My orders',list(w?.orders).length,'orders'],['Invoices',list(w?.invoices).length,'documents']];
 return `<div class="v3-hero"><p>Welcome, ${esc(userName())}</p><h1>${isCustomerPreview()?'Customer portal — assisted service.':isVendorContext()?'Selected vendor workspace.':isAdminPortal()?'Manage your platform, simply.':isVendor()?'Your vendor workspace, simplified.':'Everything your business needs, in one place.'}</h1><p>${isCustomerPreview()?'Review prices, orders and bills; any action taken on behalf is marked with the signed-in person’s name and role.':isVendorContext()?'Inspect the selected vendor’s products, customers, orders and finance.':isAdminPortal()?'Manage vendors, access, approvals, finance and data without complexity.':isVendor()?'Update products, serve customers and track each order through collection.':'See prices negotiated for your account, shop, and approve documents.'}</p></div><div class="v3-kpi">${cards.map(([title,n,route])=>`<button data-route="${route}"><small>${title}</small><strong>${n}</strong><span>View →</span></button>`).join('')}</div>${isAdminPortal()&&!state.tenantId?panel('Choose your context','<p>Select a vendor in the top bar to review its operations, then choose a customer to view that customer’s records.</p>') :''}`;
}
function vendorSelector(){return `<label class="v3-select-label">Vendor<select id="v3-vendor-select"><option value="">Select vendor</option>${Object.entries(state.tenantChoices||{}).map(([id,v])=>`<option value="${esc(id)}" ${id===state.tenantId?'selected':''}>${esc(v.name||id)}</option>`).join('')}</select></label>`;}
const form=(id,fields,submit='Save')=>`<form id="${id}" class="v3-form cols">${fields}<div class="v3-form-bottom"><button class="v3-button">${submit}</button></div></form>`;
const field=(name,label,type='text',value='',extra='')=>`<label>${label}<input type="${type}" name="${name}" value="${esc(value)}" ${extra}></label>`;
function suppliers(){
 const records=list(state.workspace?.suppliers),canManage=canEditVendor();
 const supplierForm=field('id','Supplier ID (blank = new)','text','','pattern="[A-Za-z0-9_-]{1,128}"')+
   field('name','Supplier name','text','','required maxlength="160"')+
   field('email','Email','email','','maxlength="160"')+
   field('phone','Phone','tel','','maxlength="30"')+
   `<label>Status<select name="status"><option value="active">Active</option><option value="inactive">Inactive</option></select></label>`;
 const rows=records.map(x=>{const locked=['frozen','archived'].includes(x.status);
 return `<tr><td><b>${esc(x.name)}</b><small class="v3-record-id">${esc(x.id)}</small></td>
   <td>${esc(x.email||'—')}</td><td>${esc(x.phone||'—')}</td><td>${esc(x.status)}</td>
   <td class="v3-manage-actions">${canManage&&!locked?button('Edit','edit-supplier',x.id,'class="quiet"')+
     button('Freeze','lifecycle-supplier-frozen',x.id,'class="quiet"')+
     button('Archive','lifecycle-supplier-archived',x.id,'class="quiet"'):''}
     ${canManage&&locked?button('Restore','lifecycle-supplier-active',x.id,'class="quiet"'):''}</td></tr>`}).join('');
 return panel('Suppliers',
  `${canManage?form('v3-supplier-form',supplierForm,'Save supplier'):''}
  <p class="v3-help">Freeze or Archive a supplier to prevent new catalog assignments while retaining its products, orders and audit history.</p>
  <div class="v3-table-wrap"><table><thead><tr><th>Supplier</th><th>Email</th><th>Phone</th><th>Status</th><th>Manage</th></tr></thead><tbody>${rows}</tbody></table></div>
  ${records.length?'':empty('No suppliers under the selected vendor.')}`,
  'Suppliers are vendor-scoped; archived and frozen records remain available for historical reporting.');
}
function catalog(){const products=list(state.workspace?.catalog);return panel('Product catalog',`${canEditVendor()?form('v3-product-form',field('id','Product ID (blank = new)')+field('name','Product name','text','','required')+field('category','Category','text','General')+field('mrp','MRP (₹)','number','','step="0.01" min="0" required')+field('salePrice','Special sale price (₹)','number','','step="0.01" min="0"')+field('taxPercent','Tax %','number','0','step="0.01" min="0" max="100"')+field('stock','Stock','number','0','min="0" step="1"')+`<label>Supplier<select name="supplierId"><option value="">Not specified</option>${list(state.workspace?.suppliers).map(x=>`<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('')}</select></label>`+`<label>Available<select name="active"><option value="true">Yes</option><option value="false">No</option></select></label>`,'Save product'):''}<div class="v3-product-grid">${products.map(p=>`<div class="v3-product-card"><small>${esc(p.category||'Product')}</small><h3>${esc(p.name)}</h3><div class="v3-prices"><s>${money(p.mrp)}</s><b>${money(p.unitPrice??p.salePrice)}</b></div>${p.customerDiscountPercent?`<small class="v3-discount">Your additional discount: ${esc(p.customerDiscountPercent)}%</small>`:''}${canEditVendor()?button('Edit','edit-product',p.id):isCustomerPreview()?button('Add to cart','cart-add',p.id):button('Add to cart','cart-add',p.id)}</div>`).join('')||empty('No products available yet.')}</div>`,'Product sale prices are visible to assigned customers. Customer agreements can add a further discount.');}
function recordCustomerError(stage,error,attemptId){
  // No names, emails, customer addresses, PAN or Auth tokens are collected.
  const raw=String(error?.code||'unknown');
  const code=raw.slice(0,90).replace(/[^a-zA-Z0-9/_-]/g,'');
  const message=String(error?.message||error||'Unknown error').slice(0,350);
  const entry={at:new Date().toISOString(),attemptId:attemptId||'form',stage,code,message};
  state.customerLastError=entry;
  state.customerErrors=[entry,...(state.customerErrors||[])].slice(0,15);
  state.error='Customer creation error ['+entry.attemptId+']: '+message;
  console.error('[cSupply V3 Customer Save]',{stage,code,attemptId:entry.attemptId,message});
  return entry;
}
function customerDiagnostics(){
 const x=state.customerLastError;
 if(!x)return '';
 return `<div class="v3-banner warning v3-customer-diagnostics" role="alert">
 <strong>Customer save error captured</strong>
 <p>Reference: ${esc(x.attemptId)} · Stage: ${esc(x.stage)} · Code: ${esc(x.code)}</p>
 <p>${esc(x.message)}</p>
 ${button('Copy error details','copy-customer-error','','class="quiet"')}
 <p class="v3-help">The entered form values are retained. This report contains no customer contact details.</p></div>`;
}
function customers(){
 const isPlatform=isAdmin(),tab=state.customerTab||'new';
 const records=list(state.workspace?.customers);
 const directory=list(state.customerDirectory||{}).sort((a,b)=>a.name.localeCompare(b.name));
 const editing=tab==='edit',draft=state.customerDraft||{};
 const cf=(key,label,type='text',extra='')=>field(key,label,type,draft[key]??'',extra);
 const fields=editing?cf('id','Customer ID','text','readonly')+
   cf('name','Customer name','text','maxlength="160"')+
   cf('email','Email','email','maxlength="160"')+
   cf('phone','Phone','tel','maxlength="30"')+
   cf('contactPerson','Contact person','text','maxlength="120"')+
   cf('address1','Address line 1','text','maxlength="200"')+
   cf('address2','Address line 2','text','maxlength="200"')+
   cf('city','City','text','maxlength="100"')+
   cf('state','State','text','maxlength="100"')+
   cf('postalCode','Postal code','text','maxlength="20"')+
   cf('website','Website (HTTPS)','url','maxlength="250"')+
   `<label>Status<select name="status"><option value="active" ${draft.status!=='inactive'?'selected':''}>Active</option>
    <option value="inactive" ${draft.status==='inactive'?'selected':''}>Inactive</option></select></label>`:cf('name','Customer name','text','required maxlength="160"');
 const activeVendors=Object.entries(state.tenantChoices||{}).filter(([,v])=>v.status==='active');
 const linked=editing?(state.customerDirectory[draft.id]?.vendorIds||[]):[];
 const selected=new Set([...linked,...(state.customerVendorSelection||[])]);
 const multiVendor=isPlatform?`<div class="v3-customer-vendors">
   <h3>Assign customer to vendors</h3><p class="v3-help">Select one or more vendors. Each vendor keeps its own catalog, prices, orders, invoices and collections. Existing links are preserved.</p>
   <div class="v3-customer-vendor-grid">${activeVendors.map(([id,v])=>`<label><input type="checkbox" name="vendorIds" value="${esc(id)}" ${selected.has(id)?'checked':''} ${linked.includes(id)?'disabled':''}>
   <span>${esc(v.name||id)}</span>${linked.includes(id)?'<small>Already assigned</small>':''}</label>`).join('')}</div>
   ${activeVendors.length?'':'<p>No active vendors available. Activate a vendor first.</p>'}
  </div>`:'';
 const choose=editing?`<label>Choose customer to edit<select id="v3-global-customer-select">
   <option value="">Select customer</option>
   ${(isPlatform?directory:records).map(c=>`<option value="${esc(c.id)}" ${draft.id===c.id?'selected':''}>${esc(c.name)} — ${esc(c.id)}</option>`).join('')}</select></label>`:'';
 const tabs=`<div class="v3-customer-tabs" role="group" aria-label="Customer editor tabs">
  <button type="button" class="v3-customer-tab ${!editing?'selected':''}" data-operation="customer-tab-new" aria-pressed="${!editing}">New Customer</button>
  <button type="button" class="v3-customer-tab ${editing?'selected':''}" data-operation="customer-tab-edit" aria-pressed="${editing}">Edit Customer</button></div>`;
 const formArea=manager()||isPlatform()?tabs+choose+
   (editing&&!draft.id?'<p class="v3-help">Select a customer or click Edit below to load existing details.</p>':
    (editing?'': '<p class="v3-help">Only the customer name is needed. Add contact details and assign one or more vendors later in Edit Customer.</p>')+
    form('v3-customer-form',fields+(editing?multiVendor:''),state.customerSaving?'Saving…':editing?'Save customer changes':'Create customer')+
    '<p id="v3-customer-invalid-message" class="v3-client-validation" role="alert" hidden></p>'):'';
 const rows=records.map(c=>{
  const frozen=['frozen','archived'].includes(c.status);
  return `<tr><td><strong>${esc(c.name)}</strong><small class="v3-record-id">${esc(c.id)}</small></td>
   <td>${esc(c.email||'—')}</td><td>${esc(c.phone||'—')}</td><td>${esc(c.status)}</td>
   <td class="v3-manage-actions">${(manager()||isPlatform)&&!frozen?button('Edit','edit-customer',c.id,'class="quiet"'):''}
   ${manager()&&!frozen?button('Freeze','lifecycle-customer-frozen',c.id,'class="quiet"')+button('Archive','lifecycle-customer-archived',c.id,'class="quiet"'):''}
   ${manager()&&frozen?button('Restore','lifecycle-customer-active',c.id,'class="quiet"'):''}</td></tr>`;
 }).join('');
 const directoryRows=isPlatform?`<h3>Global customer directory</h3><div class="v3-table-wrap"><table>
 <thead><tr><th>Customer</th><th>Assigned vendors</th><th></th></tr></thead><tbody>
 ${directory.map(c=>`<tr><td>${esc(c.name)}<small class="v3-record-id">${esc(c.id)}</small></td>
  <td>${(c.vendorIds||[]).map(id=>esc(state.tenantChoices[id]?.name||id)).join(', ')}</td>
  <td>${button('Edit / Assign','edit-global-customer',c.id,'class="quiet"')}</td></tr>`).join('')}</tbody></table></div>`:'';
 return panel('Customers',`${customerDiagnostics()}${formArea}
  <h3>${state.tenantId?'Customers for selected vendor':'Vendor customer records'}</h3>
  <div class="v3-table-wrap"><table><thead><tr><th>Customer</th><th>Email</th><th>Phone</th><th>Status</th><th>Manage</th></tr></thead><tbody>${rows}</tbody></table></div>
  ${records.length?'':empty('No customers under this selected vendor.')}
  ${directoryRows}`,
  'One customer identity may be assigned to several vendors. Vendor-specific financial and pricing records remain separate.');
}

function pricing(){const rows=list(state.workspace?.customers),catalog=list(state.workspace?.catalog);return panel('Special prices',(manager()?form('v3-pricing-form',`<label>Customer<select name="customerId" required><option value="">Choose customer</option>${rows.map(x=>`<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('')}</select></label>`+field('defaultDiscountPercent','Customer-wide discount (%)','number','0','min="0" max="100" step="0.01"')+`<label>Product for override (optional)<select name="productId"><option value="">All products (default percentage)</option>${catalog.map(x=>`<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('')}</select></label>`+field('productDiscount','Selected product discount (%)','number','0','min="0" max="100" step="0.01"')+`<p class="v3-help">Example: MRP ₹100 → sale ₹95 → 15% customer discount = ₹80.75. A selected-product customer percentage overrides the customer-wide rate for that product.</p>`,'Save customer pricing'):'')+`<div class="v3-table-wrap"><table><thead><tr><th>Customer</th><th>General discount</th><th>Product-specific</th></tr></thead><tbody>${rows.map(c=>{const p=state.workspace?.pricing?.[c.id]||{};return `<tr><td>${esc(c.name)}</td><td>${esc(p.defaultDiscountPercent||0)}%</td><td>${Object.entries(p.productDiscounts||{}).map(([id,v])=>esc((state.workspace?.catalog||{})[id]?.name||id)+': '+v+'%').join(', ')}</td></tr>`;}).join('')}</tbody></table></div>`,'Manage negotiated pricing per customer.');}
const statusText=s=>({placed:'New order',accepted:'Accepted',pi_prepared:'PI draft',pi_issued:'PI issued',pi_approved:'PI approved',invoiced:'Invoiced',draft:'Draft',issued:'Issued',approved:'Approved',paid:'Paid',partially_paid:'Partially paid'}[s]||s);
function orders(){if(isAdminPortal()&&!state.tenantId)return platformListing('orders','All vendor orders');const w=state.workspace;const rows=list(w?.orders);return panel(canEditVendor()?'Order queue':'My orders',`<div class="v3-table-wrap"><table><thead><tr><th>Order</th><th>Customer</th><th>Amount</th><th>Status</th><th>Action</th></tr></thead><tbody>${rows.map(o=>`<tr><td>${esc(o.id.slice(0,9))}</td><td>${esc(o.customerId)}${o.doneBy?`<small class="v3-done-by">Done by ${esc(o.doneBy.name)} (${esc(o.doneBy.role)})</small>`:''}</td><td>${money(o.total)}</td><td><span class="v3-tag">${esc(statusText(o.status))}</span></td><td>${isVendor()&&o.status==='placed'?button('Accept','acceptOrder',o.id):isVendor()&&o.status==='accepted'?button('Generate PI','draftPI',o.id):''} ${isVendor()&&['placed','accepted'].includes(o.status)?button('Edit','edit-order',o.id)+button('Cancel','cancel-order',o.id):''}</td></tr>`).join('')}</tbody></table>${rows.length?'':empty('No orders yet.')}</div>${!isCustomerPreview()&&state.editingOrder&&w?.orders?.[state.editingOrder]?orderEditPanel(w.orders[state.editingOrder]):''}`,canEditVendor()?'Accept an order before generating its proforma invoice.':'Vendor processing and approval status is shown here.');}
function orderEditPanel(order){return `<section class="v3-order-edit"><h3>Edit order ${esc(order.id.slice(0,10))}</h3><p>Adjust quantities before PI preparation. A reason is required and all changes are audited.</p><form id="v3-order-edit-form" class="v3-form"><input type="hidden" name="orderId" value="${esc(order.id)}">${(order.lines||[]).map(l=>`<label>${esc(l.productName)}<input name="qty_${esc(l.productId)}" type="number" min="1" max="10000" step="1" required value="${Number(l.quantity)}"></label>`).join('')}<label>Reason for edit<input name="reason" required minlength="10" maxlength="500" placeholder="Explain the change to the customer"></label><button class="v3-button">Save order changes</button></form></section>`;}
function documents(){if(isAdminPortal()&&!state.tenantId)return platformListing('proformas','Proforma invoices across vendors')+platformListing('invoices','Invoices across vendors');const w=state.workspace,pi=list(w?.proformas),invoices=list(w?.invoices);return `${panel('Proforma invoices',`<div class="v3-table-wrap"><table><thead><tr><th>PI</th><th>Amount incl. tax</th><th>Status</th><th>Action</th></tr></thead><tbody>${pi.map(p=>`<tr><td>${esc(p.id.slice(0,9))}</td><td>${money(p.total)}</td><td>${esc(statusText(p.status))}${p.doneBy?`<small class="v3-done-by">Done by ${esc(p.doneBy.name)} (${esc(p.doneBy.role)})</small>`:''}</td><td>${button('Print / PDF','print-pi',p.id)} ${isVendor()&&p.status==='draft'?button('Issue PI','issuePI',p.id):(state.role==='customer'||isCustomerPreview())&&p.status==='issued'?button(isCustomerPreview()?'Approve PI on behalf':'Approve PI','approvePI',p.id):isVendor()&&p.status==='approved'?button('Create invoice','draftInvoice',p.id):''}</td></tr>`).join('')}</tbody></table></div>${pi.length?'':empty('No proforma invoices yet.')}`,'Customer approval is required before an invoice draft can be generated.')}${panel('Invoices',`<div class="v3-table-wrap"><table><thead><tr><th>Invoice</th><th>Total</th><th>Status</th><th>Action</th></tr></thead><tbody>${invoices.map(i=>`<tr><td>${esc(i.reference||i.id.slice(0,9))}</td><td>${money(i.total)}</td><td>${esc(statusText(i.status))}</td><td>${button('Print / PDF','print-invoice',i.id)} ${manager()&&i.status==='draft'?button('Issue invoice','issueInvoice',i.id):''}</td></tr>`).join('')}</tbody></table></div>${invoices.length?'':empty('No invoices issued.')}`,'Only the Vendor Admin or cAdmin can issue invoices. Reconciled payments update balances separately.')}`;}
function payments(){if(isAdminPortal()&&!state.tenantId)return platformListing('invoices','Collections across vendors')+platformListing('payments','Reconciled payments');const invoices=list(state.workspace?.invoices),payments=list(state.workspace?.payments);const eligible=invoices.filter(i=>['issued','partially_paid'].includes(i.status));return panel('Payment reconciliation',`${manager()?form('v3-payment-form',`<label>Issued invoice<select name="invoiceId" required><option value="">Select invoice</option>${eligible.map(i=>`<option value="${esc(i.id)}">${esc(i.reference||i.id.slice(0,9))} · balance ${money(i.total-(i.receivedPaise||0)/100)}</option>`).join('')}</select></label>`+field('amount','Amount received (₹)','number','','min="0.01" step="0.01" required')+field('bankReference','Bank transaction reference','text','','required minlength="4"')+field('receivedAt','Received date','date',new Date().toISOString().slice(0,10),'required')+`<p class="v3-help">Manual bank-statement reconciliation: review the external bank statement before confirming. This does not connect to a bank.</p>`,'Reconcile payment'):''}<div class="v3-table-wrap"><table><thead><tr><th>Reference</th><th>Invoice</th><th>Amount</th><th>Verified method</th></tr></thead><tbody>${payments.map(p=>`<tr><td>${esc(p.bankReference)}</td><td>${esc(p.invoiceId?.slice(0,9))}</td><td>${money(p.amount)}</td><td>Manual bank statement</td></tr>`).join('')}</tbody></table></div>`,'Duplicate bank references and payments exceeding invoice balances are rejected.');}
function reports(){
 if(isAdminPortal()&&!state.tenantId){
  const p=platformSummary(),t=p.totals||{},a=p.actionCounts||{};
  return panel('Platform reports',
  `<div class="v3-kpi">
    <div><small>Vendors / Active</small><strong>${Number(p.vendors||0)} / ${Number(p.activeVendors||0)}</strong></div>
    <div><small>Orders</small><strong>${Number(t.orders||0)}</strong></div>
    <div><small>Invoiced value</small><strong>${money(t.invoiced)}</strong></div>
    <div><small>Reconciled receipts</small><strong>${money(t.received)}</strong></div>
    <div><small>Outstanding invoices</small><strong>${money(t.outstanding)}</strong></div>
    <div><small>Pending profiles</small><strong>${Number(a.pendingUsers||0)}</strong></div>
    <div><small>Issued PIs awaiting approval</small><strong>${Number(a.issuedPIs||0)}</strong></div>
    <div><small>Draft invoices</small><strong>${Number(a.draftInvoices||0)}</strong></div></div>
    <p class="v3-help">V3-only aggregated results. Select a vendor to review its detailed financial records.</p>${button("Export report CSV","export-report","","class=\"quiet\"")}`,
    'Summary is read-only; financial figures require reconciliation against issued documents.');
 }
 const w=state.workspace||{},inv=list(w.invoices),orders=list(w.orders);
 const total=inv.reduce((n,x)=>n+Number(x.total||0),0);
 const received=inv.reduce((n,x)=>n+Number(x.receivedPaise||0)/100,0);
 return panel('Business reports',`<div class="v3-kpi"><div><small>Total orders</small><strong>${orders.length}</strong></div><div><small>Invoiced value</small><strong>${money(total)}</strong></div><div><small>Reconciled receipts</small><strong>${money(received)}</strong></div><div><small>Outstanding</small><strong>${money(Math.max(0,total-received))}</strong></div></div>`,
 'Totals are calculated from authorized V3 invoices. No legacy data is included.');
}

function settings(){return `${panel('Invoice and tax settings',manager()?form('v3-tax-form',field('invoicePrefix','Invoice prefix','text','INV','maxlength="12"'),'Confirm tax configuration')+'<p class="v3-help">Product tax percentages are set individually in Products. Verify rates with your finance team.</p>':'<p>Settings are managed by the Vendor Admin.</p>')}${isAdmin()?panel('Demo dataset',`<p>Sample records are isolated from real transactions under <code>/Versions/Version3_0/demoFixtures/</code>.</p><div class="v3-action-row">${button('Check data status','demo-status')}${button('Populate Dummy Data','demo-seed')}${button('Delete Dummy Data','demo-delete')}</div>`):''}`;}
function vendorDetailsPanel(){
 if(!isAdmin()||!state.vendorDetailId)return '';
 const id=state.vendorDetailId,info=state.vendorDetails||{},vendor=state.tenantChoices[id]||{};
 const entry=(key,label,type='text',attr='')=>field(key,label,type,info[key]??'',attr);
 const rows=entry('legalName','Legal business name','text','required maxlength="160"')+
  entry('tradeName','Trading name','text','maxlength="160"')+
  entry('pan','PAN','text','maxlength="10" pattern="[A-Za-z]{5}[0-9]{4}[A-Za-z]"')+
  entry('gstin','GSTIN','text','maxlength="15"')+
  entry('address1','Address line 1','text','maxlength="200"')+
  entry('address2','Address line 2','text','maxlength="200"')+
  entry('city','City','text','maxlength="100"')+
  entry('state','State','text','maxlength="100"')+
  entry('postalCode','PIN / Postal code','text','maxlength="15"')+
  entry('country','Country','text','maxlength="80"')+
  entry('website','Website (HTTPS)','url','maxlength="250"')+
  entry('email','Email address','email','maxlength="200"')+
  entry('phone','Contact number','tel','maxlength="30"')+
  entry('alternatePhone','Alternate number','tel','maxlength="30"')+
  entry('contactPerson','Contact person','text','maxlength="120"')+
  `<label class="v3-vendor-notes">Notes<textarea name="notes" maxlength="1000" rows="3">${esc(info.notes||'')}</textarea></label>`;
 const files=list(state.vendorFiles);
 const attachments=files.map(file=>`<div class="v3-vendor-file"><div><b>${esc(file.name)}</b><small>${esc(file.category||'attachment')} · ${Math.ceil((file.byteLength||0)/1024)} KB</small></div>
   ${button(file.category==='photo'?'View photo':'Download','vendor-download-file',file.id,'class="quiet"')}
   ${button('Delete','vendor-delete-file',file.id,'class="quiet"')}</div>`).join('')||empty('No photos or attachments uploaded.');
 const preview=state.vendorPreview?.tenantId===id?`<div class="v3-vendor-preview"><img src="${esc(state.vendorPreview.url)}" alt="${esc(state.vendorPreview.name)}"></div>`:'';
 return panel('Vendor details — '+esc(vendor.name||id),
  `<p class="v3-help">Vendor ID: ${esc(id)}. PAN, GSTIN and uploaded documents are private to cAdmin.</p>`+
  form('v3-vendor-details-form',rows,'Save vendor details')+
  `<div class="v3-vendor-uploads"><h3>Photos & attachments</h3><p>Up to 20 private files per vendor, 4 MB each. JPG, PNG, WebP, PDF, DOCX or XLSX. Documents are not public.</p>
  <form id="v3-vendor-upload-form" class="v3-vendor-upload-form">
   <label>File type<select name="category"><option value="photo">Photo</option><option value="attachment">Document / other attachment</option></select></label>
   <label>Select file<input type="file" name="file" accept=".jpg,.jpeg,.png,.webp,.pdf,.docx,.xlsx" required></label>
   <button type="submit" class="v3-button">Upload file</button>
  </form>${preview}${attachments}</div>`,
  'Business identity, statutory information, contact details and protected files.'
 );
}
function vendors(){
 const data=list(state.tenantChoices);
 const add=form('v3-create-vendor',field('name','Vendor name','text','','required minlength="2" maxlength="120"')+
  field('tenantId','Vendor ID (optional)','text','','pattern="[A-Za-z0-9_-]{1,96}" maxlength="96"'),'Create vendor');
 const rows=data.map(v=>{const locked=['frozen','archived'].includes(v.status);
  return `<tr><td><strong>${esc(v.name)}</strong><small class="v3-record-id">${esc(v.id)}</small></td><td>${esc(v.status)}</td>
   <td class="v3-manage-actions">
     ${button('Vendor details','vendor-details',v.id,'class="quiet"')}
     ${button('View operations','choose-vendor',v.id,'class="quiet"')}
     ${!locked?button('Edit name','edit-vendor',v.id,'class="quiet"'):''}
     ${v.status==='pending'||v.status==='suspended'?button('Activate','activate-vendor',v.id,'class="quiet"'):''}
     ${!locked?button('Freeze','lifecycle-vendor-frozen',v.id,'class="quiet"')+button('Archive','lifecycle-vendor-archived',v.id,'class="quiet"'):''}
     ${locked?button('Restore','lifecycle-vendor-active',v.id,'class="quiet"'):''}
   </td></tr>`}).join('');
 const selected=state.vendorEditId&&state.tenantChoices[state.vendorEditId];
 const edit=selected?`<section class="v3-inline-edit"><h3>Edit vendor: ${esc(selected.name)}</h3>
  ${form('v3-edit-vendor-form',field('tenantId','Vendor ID','text',selected.id,'readonly')+
  field('name','Vendor name','text',selected.name,'required minlength="2" maxlength="120"'),'Save vendor name')}
  <p>Renaming preserves the vendor ID and historical documents.</p></section>`:'';
 return panel('Vendors',`${add}<p class="v3-help">New vendors start Pending. Freeze or Archive is non-destructive and blocks new transactions until restored.</p>
  <div class="v3-table-wrap"><table><thead><tr><th>Vendor</th><th>Status</th><th>Manage</th></tr></thead><tbody>${rows}</tbody></table></div>
  ${edit}${vendorDetailsPanel()}`,'All V3 vendor history, users, inventory and finance documents remain preserved.');
}
function users(){
 const choices=isAdmin()?state.tenantChoices:{[state.tenantId]:{name:state.tenantId}};
 const vendorOptions=Object.entries(choices).map(([id,v])=>`<option value="${esc(id)}" ${id===state.tenantId?'selected':''}>${esc(v.name||id)}</option>`).join('');
 const customers=Object.entries(state.customerChoices||{}).map(([id,c])=>`<option value="${esc(id)}">${esc(c.name||id)}</option>`).join('');
 const pending=list(isAdmin()?state.adminData?.profiles:state.workspace?.pendingProfiles).filter(p=>p.status==='pending');
 const selected=pending.find(x=>x.id===state.selectedPendingUid);
 const role=state.selectedPendingRole||(selected?.accountIntent==='vendor'?(isAdmin()?'tenantAdmin':'tenantStaff'):'customer');
 const options=(value,title)=>`<option value="${esc(value)}" ${role===value?'selected':''}>${esc(title)}</option>`;
 const roleFields=field('uid','Firebase user UID','text',state.selectedPendingUid||'','required')+
  `<label>Vendor<select name="tenantId" required><option value="">Choose vendor</option>${vendorOptions}</select></label>`+
  `<label>Role<select name="role" id="v3-pending-role">${options('customer','Customer')}${options('tenantStaff','Vendor Staff')}${isAdmin()?options('tenantAdmin','Vendor Admin'):''}</select></label>`+
  `<label>Customer (for Customer role)<select name="customerId" ${role==='customer'?'required':''}><option value="">Choose an active customer</option>${customers}</select></label>`;
 const verification=state.adminData?.verification||{};
 const emailStatus=p=>{
  if(!isAdmin())return 'Verification must be confirmed before assignment';
  const verified=verification[p.id];
  if(verified?.emailVerified===true&&!verified.disabled)return 'Email verified';
  if(verified?.disabled)return 'Account disabled';
  if(verified?.missing)return 'Firebase Auth user not found';
  if(verified?.emailVerified===false)return 'Email not verified';
  return 'Verification status unavailable';
 };
 const requests=`<h3>Pending registration requests</h3><div class="v3-action-row">${button('Refresh verification status','refresh-pending-users','','class="quiet"')}</div><div class="v3-table-wrap"><table><thead><tr><th>Name</th><th>Email</th><th>Verification</th><th>Requested vendor</th><th>Type</th><th>Assign</th></tr></thead><tbody>${pending.map(p=>`<tr><td>${esc(p.displayName)}</td><td>${esc(p.email)}</td><td>${esc(emailStatus(p))}</td><td>${esc(p.requestedVendor)}</td><td>${esc(p.accountIntent)}</td><td>${button('Select','select-pending-user',p.id)}</td></tr>`).join('')}</tbody></table></div>${pending.length?'':empty('No pending user profiles.')}`;
 const verificationNotice=selected&&isAdmin()&&verification[selected.id]?.emailVerified===false?
  `<div class="v3-banner warning" role="status"><strong>${esc(selected.email)} has not verified their email.</strong>
   <p>Ask this user to sign in using My Profile, select Send verification email, open the verification link, then return and refresh. Assigning a role remains blocked until Firebase Auth confirms verification.</p></div>`:'';
 const formContent=state.tenantId?form('v3-role-form',roleFields,'Assign role'):
  '<div class="v3-empty"><p>Select a vendor in the top header before assigning users. Customers must first be registered under that vendor.</p></div>';
 const invitationRole=state.inviteRole||'customer';
 const inviteOptions=role=>`<option value="${role}" ${invitationRole===role?'selected':''}>${role==='tenantAdmin'?'Vendor Admin':role==='tenantStaff'?'Vendor Staff':'Customer'}</option>`;
 const invitations=list(state.invitations).filter(x=>!state.tenantId||x.tenantId===state.tenantId)
   .sort((a,b)=>(b.createdAt||0)-(a.createdAt||0));
 const inviteForm=state.tenantId&&(isAdmin()||state.role==='tenantAdmin')?
   form('v3-invite-user-form',
     field('email','Invite by email','email',state.inviteEmail||'','required autocomplete="off"')+
     `<label>Vendor<select name="tenantId" required><option value="${esc(state.tenantId)}">${esc(state.tenantChoices[state.tenantId]?.name||state.tenantId)}</option></select></label>`+
     `<label>Role<select name="role" id="v3-invite-role">${inviteOptions('customer')}${inviteOptions('tenantStaff')}${isAdmin()?inviteOptions('tenantAdmin'):''}</select></label>`+
     `<label>Customer (required for Customer role)<select name="customerId" ${invitationRole==='customer'?'required':''}><option value="">Select active customer</option>${customers}</select></label>`,
     'Save email invitation'):
     '<p class="v3-help">Select a vendor in the top header to invite users. Vendor Admin can invite only users for their own vendor.</p>';
 const invitationTable=`<div class="v3-table-wrap"><table><thead><tr><th>Email</th><th>Vendor</th><th>Role</th><th>Status</th><th>Action</th></tr></thead><tbody>${invitations.map(x=>`<tr><td>${esc(x.email)}</td><td>${esc(state.tenantChoices[x.tenantId]?.name||x.tenantId)}</td><td>${esc(x.role)}</td><td>${esc(x.status)}</td><td>${x.status==='pending'?button('Revoke','revoke-v3-invite',x.id):'—'}</td></tr>`).join('')}</tbody></table></div>${invitations.length?'':empty('No email invitations for this vendor.')}`;
 const hint='<p class="v3-help">Firebase email verification is mandatory. The target must verify their own email before assignment. Customer roles require an existing active customer record. Only cAdmin can appoint Vendor Admins.</p>';
 const managed=state.managedUsers||[];
 const canModify=u=>!!state.tenantId&&u.tenantId===state.tenantId&&u.role!=='cAdmin'&&(isAdmin()||state.role==='tenantAdmin'&&['customer','tenantStaff'].includes(u.role));
 const managedRows=managed.map(u=>{
  const allow=canModify(u),locked=['frozen','archived'].includes(u.accessStatus);
  return `<tr><td>${esc(u.displayName||'—')}<small class="v3-record-id">${esc(u.uid)}</small></td>
  <td>${esc(u.email)}</td><td>${esc(u.role)}</td><td>${esc(u.tenantId||'—')}</td><td>${esc(u.accessStatus||u.profileStatus||'pending')}</td>
  <td class="v3-manage-actions">${allow&&!locked?button('Edit','edit-user',u.uid,'class="quiet"')+
   button('Freeze','lifecycle-user-frozen',u.uid,'class="quiet"')+
   button('Archive','lifecycle-user-archived',u.uid,'class="quiet"'):''}
   ${allow&&locked?button('Restore','lifecycle-user-active',u.uid,'class="quiet"'):''}
   ${!allow?'Protected / select vendor':''}</td></tr>`}).join('');
 const editing=managed.find(u=>u.uid===state.editingUserId);
 const editUser=editing&&canModify(editing)?`<section class="v3-inline-edit"><h3>Edit user</h3>
 ${form('v3-edit-user-form',field('uid','Firebase UID','text',editing.uid,'readonly')+
 field('displayName','Name','text',editing.displayName,'required minlength="2" maxlength="100"')+
 field('phone','Phone','tel',editing.phone,'maxlength="30"')+
 field('organization','Organization','text',editing.organization,'maxlength="120"'),'Save user details')}
 <p>Authentication email cannot be changed here. Freeze and Archive preserve prior records and V3 audit history.</p></section>`:'';
 const managedSection=`<h3>Existing V3 users</h3><div class="v3-table-wrap"><table><thead><tr>
 <th>Name</th><th>Email</th><th>Role</th><th>Vendor</th><th>Access</th><th>Actions</th></tr></thead><tbody>${managedRows}</tbody></table></div>
 ${managed.length?'':empty('No V3 user records in the selected scope.')}${editUser}`;
 return panel('Users & Roles',panel('Invite users by email',inviteForm+invitationTable+managedSection,'After signup or sign-in, a matching verified Firebase email automatically activates the assigned V3 role. An invitation does not send an email itself.')+requests+verificationNotice+formContent+hint,'Secure role assignment uses the authenticated Firebase account, not an email entered by the administrator.');
}

function platformSummary(){return state.adminData?.platform||{};}
function platformListing(kind,title){
 const p=platformSummary(),rows=list(p[kind]);
 return panel(title,`<div class="v3-table-wrap"><table><thead><tr><th>Vendor</th><th>Reference</th><th>Customer</th><th>Amount</th><th>Status</th><th>Action</th></tr></thead><tbody>${rows.map(x=>`<tr><td>${esc(x.vendorName||x.tenantId)}</td><td>${esc(x.reference||x.id?.slice(0,10)||'—')}</td><td>${esc(x.customerId||'—')}</td><td>${money(x.total??x.amount??0)}</td><td>${esc(statusText(x.status))}</td><td>${button('Open vendor','choose-vendor',x.tenantId,'class="quiet"')}</td></tr>`).join('')}</tbody></table></div>${rows.length?'':empty('No V3 records are available for this category.')}`,'Platform overview is read-only until a vendor is selected. Actions remain vendor-scoped.');
}
function approvals(){
 const p=platformSummary(),profiles=list(state.adminData?.profiles).filter(x=>x.status==='pending');
 const pendingPIs=list(p.proformas).filter(x=>x.status==='issued');
 const draftInvoices=list(p.invoices).filter(x=>x.status==='draft');
 return panel('Approvals and requests',
 `<p>Requests requiring action across V3. Customer PI approvals are not automatically granted by this page.</p>
 <div class="v3-kpi"><button data-route="users"><small>Pending user profiles</small><strong>${profiles.length}</strong><span>Assign roles →</span></button>
 <button data-route="documents"><small>PIs awaiting customer approval</small><strong>${pendingPIs.length}</strong><span>Review →</span></button>
 <button data-route="documents"><small>Draft invoices</small><strong>${draftInvoices.length}</strong><span>Review →</span></button></div>
 <h3>Pending user requests</h3>
 <div class="v3-table-wrap"><table><thead><tr><th>User</th><th>Email</th><th>Requested vendor</th><th>Action</th></tr></thead><tbody>
 ${profiles.map(x=>`<tr><td>${esc(x.displayName)}</td><td>${esc(x.email)}</td><td>${esc(x.requestedVendor)}</td><td><button class="v3-button" data-route="users">Review role</button></td></tr>`).join('')}</tbody></table></div>
 <h3>Issued PIs awaiting customer approval</h3>
 <div class="v3-table-wrap"><table><thead><tr><th>Vendor</th><th>PI</th><th>Customer</th><th>Amount</th><th>Action</th></tr></thead><tbody>
 ${pendingPIs.map(x=>`<tr><td>${esc(x.vendorName)}</td><td>${esc(x.id?.slice(0,10))}</td><td>${esc(x.customerId)}</td><td>${money(x.total)}</td><td>${button('Open vendor','choose-vendor',x.tenantId,'class="quiet"')}</td></tr>`).join('')}</tbody></table></div>`,
 'Approval and customer-consent controls remain enforced by trusted V3 Functions.');
}
function audit(){
 const records=list(state.adminData?.audit).sort((a,b)=>(Number(b.at)||0)-(Number(a.at)||0));
 return panel('Audit and accountability',`<p>Combined V3 role, vendor administration and commerce events, most recent first.</p>
 ${button("Export audit CSV","export-audit","","class=\"quiet\"")}<div class="v3-table-wrap"><table><thead><tr><th>Action</th><th>Actor UID</th><th>Vendor</th><th>Source</th><th>Date</th></tr></thead><tbody>
 ${records.map(a=>`<tr><td>${esc(a.action||a.operation)}</td><td>${esc(a.actorUid||a.createdBy||'system')}</td><td>${esc(a.vendorName||a.tenantId||'Platform')}</td><td>${esc(a.source||'system')}</td><td>${a.at?esc(new Date(a.at).toLocaleString()):''}</td></tr>`).join('')}</tbody></table></div>${records.length?'':empty('No audited actions found in the current V3 records.')}`,
 'Audit entries are server-authored. This screen does not permit editing or deleting audit history.');
}
function printDocument(kind,id){
 const source=kind==='pi'?state.workspace?.proformas:state.workspace?.invoices;
 const doc=source?.[id];if(!doc)return;
 const label=kind==='pi'?'PROFORMA INVOICE':doc?.status==='draft'?'DRAFT INVOICE — NOT ISSUED':'INVOICE';
 const rows=(doc.lines||[]).map(l=>`<tr><td>${esc(l.productName||l.productId)}</td><td>${esc(l.quantity)}</td><td>${money(l.unitPrice)}</td><td>${money(l.lineTotal)}</td></tr>`).join('');
 const html=`<!doctype html><html><head><title>${label} ${esc(id)}</title><meta charset="utf-8"><style>body{font:14px Arial;padding:48px;color:#222}h1{font-size:28px}table{border-collapse:collapse;width:100%;margin:24px 0}th,td{padding:12px;border-bottom:1px solid #ddd;text-align:left}.meta{color:#777}.totals{font-size:18px;text-align:right}</style></head><body><h1>cSupply V3 · ${label}</h1><p class="meta">Reference: ${esc(doc.reference||id)} · Status: ${esc(doc.status)} · Vendor: ${esc(state.tenantId)} · Customer: ${esc(doc.customerId)}</p><table><tr><th>Product</th><th>Quantity</th><th>Rate</th><th>Amount</th></tr>${rows}</table><p class="totals">Subtotal ${money(doc.subtotal??doc.total-doc.tax)}<br>Tax ${money(doc.tax)}<br><strong>Total ${money(doc.total)}</strong></p><p class="meta">Generated from the recorded V3 document. A draft is not a tax-issued invoice.</p><script>window.onload=()=>window.print();<\/script></body></html>`;
 const w=window.open('','_blank','width=800,height=950');if(!w){state.error='Allow pop-ups to print the document';draw();return;}w.opener=null;w.document.open();w.document.write(html);w.document.close();
}
function cartSummary(){const cat=state.workspace?.catalog||{};const lines=Object.entries(state.cart).filter(([id,qty])=>cat[id]&&qty>0).map(([productId,quantity])=>({productId,quantity}));let totals=null;try{totals=priceOrder(lines,Object.fromEntries(Object.entries(cat).map(([id,p])=>[id,{...p,salePrice:p.unitPrice??p.salePrice,active:true,mrp:p.unitPrice??p.mrp}])));}catch{}return {lines,totals};}
function shop(){if(isCustomerPreview()&&!state.customerId)return panel('Choose a customer','<p>Choose a customer from the top bar to view negotiated prices and create an assisted order.</p>');const cat=list(state.workspace?.catalog),{lines,totals}=cartSummary();return `${catalog()}${panel('Your cart',`<div class="v3-cart">${lines.map(l=>`<div>${esc(cat.find(x=>x.id===l.productId)?.name)} × ${l.quantity} ${button('−','cart-sub',l.productId)}</div>`).join('')||empty('Your cart is empty.')}<h3>Indicative total: ${money(totals?.total)}</h3>${button(isCustomerPreview()?'Place order on behalf':'Place order','placeOrder','',''+(!lines.length?'disabled':''))}</div>`,'The vendor will validate and accept your order. Prices are recalculated securely when submitted.')}`;}
function restrictedPage(route){
 const item=navItems().find(([key])=>key===route);
 const label=item?.[1]||'This workspace';
 const message=state.status==='pending'?'Your account is signed in, but your V3 role is awaiting assignment. Orders, documents and vendor actions become available only after authorized approval.':state.status==='profile-required'?'Please complete your profile before requesting access.':'Sign in with an authorized account to access these records.';
 return panel(label+' — Access pending',`<div class="v3-empty"><p>${esc(message)}</p><button class="v3-button" data-route="profile">View my profile</button></div>`,'We keep protected business information hidden until your access is verified.');
}
function supports(){return panel('Supports','<div id="v3-support-admin-root" aria-label="cAdmin support task checklist"></div>','All V3 support requests with status, attachments and completion audit.');}
function appPage(){const route=state.view;
 if(state.status!=='ready'&&!['home','profile'].includes(route))return restrictedPage(route);
 if(isAdminPortal()&&!state.tenantId&&['catalog','suppliers','pricing'].includes(route))
  return panel('Select a vendor first','<p>Choose a vendor in the top header to manage its catalog, suppliers, customers and special prices. No cross-vendor changes are made without a selection.</p>');
 if(state.status==='ready'&&isCustomerPreview()&&!state.customerId&&route!=='profile')return panel('Choose a customer','<p>Select a customer above to view their read-only Customer portal.</p>');
 if(state.status==='ready'&&isVendor()&&!state.tenantId&&route!=='profile')return panel('Choose a vendor','<p>Select a vendor above to view the Vendor portal.</p>');
 switch(route){case 'home':return home();case 'profile':return profile();case 'shop':return shop();case 'catalog':return catalog();case 'suppliers':return suppliers();case 'customers':return customers();case 'pricing':return pricing();case 'orders':return orders();case 'documents':return documents();case 'payments':return payments();case 'reports':return reports();case 'settings':return settings();case 'vendors':return vendors();case 'users':return users();case 'approvals':return approvals();case 'audit':return audit();case 'supports':return supports();default:return home();}}
function draw(){const nav=navItems();if(!nav.some(([v])=>v===state.view))state.view='home';const content=appPage();appRoot.innerHTML=`<div class="v3-shell">${header()}<main class="v3-main"><div class="v3-page-title"><small>${isAdminPortal()?'cAdmin':isVendor()?'Vendor portal':'Customer portal'}</small><h1>${esc(nav.find(([k])=>k===state.view)?.[1]||'Home')}</h1><p>Quick, guided actions with secure approvals and clear status.</p></div>${state.loading?'<div class="v3-banner">Loading your V3 data…</div>':''}${state.error?`<div class="v3-banner warning" role="alert">${esc(state.error)}</div>`:''}${state.notice?`<div class="v3-banner ok" role="status">${esc(state.notice)}</div>`:''}${isCustomerPreview()?`<div class="v3-banner" role="status">${state.customerId?'Customer portal: '+esc(state.customerChoices[state.customerId]?.name||state.customerId):'Select a customer'} at ${esc(state.tenantChoices[state.tenantId]?.name||state.tenantId||'Assigned vendor')}. You remain signed in as ${esc(state.role)}; no customer impersonation.</div>`:''}${content}<footer>cSupply V3.20 · Existing Firebase · V3 namespace only · ${state.status==='ready'?'Authenticated role':'No live permissions'}</footer></main></div>`;supportWidget?.renderAdmin(appRoot.querySelector('#v3-support-admin-root'));}
function go(v){state.view=v;state.menu=false;state.error='';state.notice='';draw();if(v==='supports'&&isAdmin())void supportWidget?.refresh();window.scrollTo(0,0);}
async function execute(action,data={}){if(isCustomerPreview()&&!['placeOrder','approvePI'].includes(action))throw Error('This operation is not authorized in the Customer portal.');state.loading=true;state.error='';draw();try{const result=await commerce(action,data);state.notice=`${action.replace(/([A-Z])/g,' $1')} completed. ${result.reference||result.status||''}`;state.cart={};await refresh();}catch(err){state.error=err.message;}finally{state.loading=false;draw();}}
function fillFrom(id,record){const form=document.getElementById(id);if(!form)return;
  for(const [key,value] of Object.entries(record)){const input=form.elements.namedItem(key);if(input&&typeof value!=='object')input.value=value??'';}
  const idInput=form.elements.namedItem('id');if(idInput&&record.id)idInput.readOnly=true;
  form.scrollIntoView({behavior:'smooth',block:'start'});
}
appRoot.addEventListener('click',async e=>{const el=e.target.closest('[data-op],[data-route],[data-operation]');if(!el)return;
 if(el.dataset.route){go(el.dataset.route);return;}
 const op=el.dataset.op,operation=el.dataset.operation;
 if(op==='back-to-admin'&&isAdmin()){state.portal='cAdmin';state.customerId=null;state.view='home';await refresh();return;}
 if(op==='profile-menu'||operation==='open-profile'){state.menu=!state.menu;draw();return;}
 if(op==='logout'||operation==='logout'){await signOut(auth);return;}
 if(op==='signup'){
  const form=document.querySelector('#v3-login-form');
  const email=form?.elements.namedItem('email')?.value;
  const password=form?.elements.namedItem('password')?.value;
  if(!email||!password){state.error='Enter an email and password to create an account.';draw();return;}
  try{
    const credential=await createUserWithEmailAndPassword(auth,email,password);
    await sendEmailVerification(credential.user);
    state.notice='Account created. Verify your email using the message sent to '+email+'. Then sign in to activate any matching invitation.';
    state.error='';draw();
  }catch(err){state.error='Unable to sign up: '+(err?.message||String(err));draw();}
  return;
 }
  if(op==='google'){try{await signInWithPopup(auth,new GoogleAuthProvider());}catch(err){state.error=err.message;draw();}return;}
 if(op==='reset'){const email=document.querySelector('[name=email]')?.value;if(!email){state.error='Enter an email address first';draw();return;}try{await sendPasswordResetEmail(auth,email);state.notice='Password reset requested';}catch(e){state.error=e.message;}draw();return;}
 if(!operation)return;
 if(operation==='toggle-menu-arrange'){if(!isAdminPortal())return;state.cAdminRearranging=!state.cAdminRearranging;draw();return;}
 if(operation==='menu-up'||operation==='menu-down'){
   if(!isAdminPortal())return;
   const i=cAdminMenuOrder().indexOf(el.dataset.id);
   await moveCAdminMenu(el.dataset.id,i+(operation==='menu-up'?-1:1));return;
 }
 if(operation==='cart-add'||operation==='cart-sub'){const id=el.dataset.id;state.cart[id]=Math.max(0,(state.cart[id]||0)+(operation==='cart-add'?1:-1));draw();return;}
 if(operation==='copy-customer-error'){
  const entries=state.customerErrors||[];
  const text=JSON.stringify({release:'V3.20',errors:entries},null,2);
  try{await navigator.clipboard.writeText(text);state.notice='Diagnostic details copied.';state.error='';}
  catch(e){state.error='Cannot access clipboard; use the displayed reference and error code.';}
  draw();return;
 }
 if(operation==='customer-tab-new'||operation==='customer-tab-edit'){
  state.customerTab=operation==='customer-tab-edit'?'edit':'new';
  state.customerDraft=null;state.customerVendorSelection=[];state.selectedGlobalCustomerId=null;
  state.customerSaving=false;state.error='';state.notice='';draw();return;
 }
 if(operation==='edit-global-customer'){
  if(!isAdmin())return;
  const customer=state.customerDirectory[el.dataset.id];if(!customer)return;
  state.customerTab='edit';state.selectedGlobalCustomerId=customer.id;
  state.customerDraft={...customer};
  state.customerVendorSelection=customer.vendorIds||[];
  state.error='';state.notice='';draw();return;
 }
 if(operation==='edit-customer'){
  if(!(manager()||isAdmin())||!state.workspace?.customers?.[el.dataset.id])return;
  state.customerTab='edit';state.selectedGlobalCustomerId=el.dataset.id;
  state.customerDraft={...state.workspace.customers[el.dataset.id]};
  state.customerVendorSelection=[state.tenantId].filter(Boolean);
  state.error='';state.notice='';draw();
  document.querySelector('#v3-customer-form [name=name]')?.focus();return;
 }
 if(operation.startsWith('edit-')){
   const table={'edit-product':['v3-product-form','catalog'],'edit-supplier':['v3-supplier-form','suppliers']}[operation];
   if(!table)return;
   fillFrom(table[0],state.workspace?.[table[1]]?.[el.dataset.id]||{});return;
 }
 if(operation==='print-pi'||operation==='print-invoice'){printDocument(operation==='print-pi'?'pi':'invoice',el.dataset.id);return;}
 if(operation==='edit-order'){state.editingOrder=el.dataset.id;draw();return;}
 if(operation==='cancel-order'){const reason=prompt('Reason for cancellation (at least 10 characters):')||'';if(reason.trim().length<10){state.error='A cancellation reason of at least 10 characters is required';draw();return;}if(confirm('Cancel this order and release reserved stock?'))await execute('cancelOrder',{orderId:el.dataset.id,reason});return;}
 if(operation==='new-customer'||operation==='new-supplier'){
  if(operation==='new-customer'){state.customerTab='new';state.customerDraft=null;state.selectedGlobalCustomerId=null;state.customerVendorSelection=[];state.customerSaving=false;state.error='';state.notice='';draw();return;}
  const id=operation==='new-customer'?'v3-customer-form':'v3-supplier-form';
  const form=document.getElementById(id);if(!form)return;
  form.reset();const input=form.elements.namedItem('id');if(input){input.readOnly=false;input.value='';}
  form.scrollIntoView({behavior:'smooth',block:'start'});return;
 }
 if(operation==='edit-vendor'){
  if(!isAdmin()||!Object.hasOwn(state.tenantChoices,el.dataset.id))return;
  state.vendorEditId=el.dataset.id;state.view='vendors';draw();return;
 }
 if(operation==='edit-user'){
  const target=state.managedUsers.find(u=>u.uid===el.dataset.id&&u.tenantId===state.tenantId);
  if(!target||!(isAdmin()||state.role==='tenantAdmin'&&['customer','tenantStaff'].includes(target.role)))return;
  state.editingUserId=target.uid;draw();return;
 }
 if(operation?.startsWith('lifecycle-')){
  const found=/^lifecycle-(vendor|customer|supplier|user)-(frozen|archived|active)$/.exec(operation);
  if(!found)return;
  const [,kind,status]=found,id=el.dataset.id;
  if(!['cAdmin','tenantAdmin'].includes(state.role))return;
  if(kind==='vendor'&&!isAdmin())return;
  const scope=kind==='vendor'?id:state.tenantId;
  if(!scope)return;
  const label=status==='frozen'?'Freeze':status==='archived'?'Archive':'Restore';
  if(!confirm(label+' '+kind+'? Existing data and documents remain retained. '+(status==='active'?'Operations may resume.':'New transactions will be restricted.')))return;
  try{
   await call('manageV3Lifecycle',{action:'setStatus',kind,tenantId:scope,id,status});
   if(kind==='user')state.editingUserId=null;
   if(kind==='vendor')state.vendorEditId=null;
   await refresh();state.notice=kind+' '+label.toLowerCase()+' successful. Historical records retained.';state.error='';draw();
  }catch(err){state.error='Unable to change '+kind+' status: '+(err?.message||String(err));draw();}
  return;
 }
 if(operation==='vendor-details'){
  if(!isAdmin())return;
  state.vendorDetailId=el.dataset.id;state.vendorPreview=null;state.vendorDetails={};state.vendorFiles={};
  state.error='';state.notice='';draw();
  try{const result=await call('manageV3Tenant',{action:'getDetails',tenantId:state.vendorDetailId});
    state.vendorDetails={legalName:state.tenantChoices[state.vendorDetailId]?.name||'',country:'India',...(result.details||{})};
    state.vendorFiles=result.files||{};
  }catch(err){state.error='Unable to load vendor details: '+(err?.message||String(err));}
  draw();return;
 }
 if(operation==='vendor-download-file'){
  if(!isAdmin()||!state.vendorDetailId)return;
  try{
   const r=await call('manageV3Tenant',{action:'readFile',tenantId:state.vendorDetailId,fileId:el.dataset.id});
   const bytes=Uint8Array.from(atob(r.base64),c=>c.charCodeAt(0));
   const blob=new Blob([bytes],{type:r.category==='photo'?r.contentType:'application/octet-stream'});
   const url=URL.createObjectURL(blob);
   if(r.category==='photo'){
    if(state.vendorPreview?.url)URL.revokeObjectURL(state.vendorPreview.url);
    state.vendorPreview={tenantId:state.vendorDetailId,url,name:r.name};draw();
   }else{
    const link=document.createElement('a');link.href=url;link.download=r.name;document.body.append(link);link.click();link.remove();URL.revokeObjectURL(url);
   }
  }catch(err){state.error='Unable to open attachment: '+(err?.message||String(err));draw();}
  return;
 }
 if(operation==='vendor-delete-file'){
  if(!isAdmin()||!state.vendorDetailId||!confirm('Permanently delete this vendor attachment?'))return;
  try{
    await call('manageV3Tenant',{action:'deleteFile',tenantId:state.vendorDetailId,fileId:el.dataset.id});
    delete state.vendorFiles[el.dataset.id];
    if(state.vendorPreview?.url)URL.revokeObjectURL(state.vendorPreview.url);
    state.vendorPreview=null;state.notice='Attachment deleted.';draw();
  }catch(err){state.error='Unable to delete attachment: '+(err?.message||String(err));draw();}
  return;
 }
 if(operation==='export-audit'||operation==='export-report'){
  if(!isAdmin())return;
  const csvValue=v=>'"'+String(v??'').replaceAll('"','""')+'"';
  const p=platformSummary(),t=p.totals||{},a=p.actionCounts||{};
  const rows=operation==='export-audit'?[
    ['Action','Actor UID','Vendor','Source','Timestamp'],
    ...list(state.adminData?.audit).map(x=>[x.action||x.operation,x.actorUid,x.vendorName||x.tenantId,x.source,x.at?new Date(x.at).toISOString():''])
  ]:[
    ['Metric','Value'],['Vendors',p.vendors||0],['Active vendors',p.activeVendors||0],
    ['Orders',t.orders||0],['Invoiced value',t.invoiced||0],['Received value',t.received||0],
    ['Outstanding',t.outstanding||0],['Pending profiles',a.pendingUsers||0],
    ['Issued PIs awaiting approval',a.issuedPIs||0],['Draft invoices',a.draftInvoices||0]
  ];
  const csv=rows.map(row=>row.map(csvValue).join(',')).join('\r\n');
  const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
  const link=document.createElement('a');link.href=url;
  link.download=operation==='export-audit'?'csupply-v3-audit.csv':'csupply-v3-platform-report.csv';
  document.body.append(link);link.click();link.remove();URL.revokeObjectURL(url);return;
 }
 if(operation==='activate-vendor'){if(!confirm('Activate this vendor for live orders?'))return;try{await call('manageV3Tenant',{action:'status',tenantId:el.dataset.id,status:'active'});state.notice='Vendor activated';await refresh();}catch(e){state.error=e.message;draw();}return;}
 if(operation==='revoke-v3-invite'){
  const invite=state.invitations[el.dataset.id];
  if(!invite||invite.status!=='pending'||!confirm('Revoke this pending user invitation?'))return;
  try{
    await call('manageV3Invitation',{action:'revoke',id:el.dataset.id,tenantId:invite.tenantId});
    await refresh();state.notice='Invitation revoked.';state.error='';draw();
  }catch(err){state.error='Unable to revoke invitation: '+(err?.message||String(err));draw();}
  return;
 }
  if(operation==='refresh-pending-users'){
  try{await refresh();state.notice='Pending account verification status refreshed.';state.error='';draw();}
  catch(err){state.error='Unable to refresh verification status: '+(err?.message||String(err));draw();}
  return;
 }
 if(operation==='select-pending-user'){
  const selected=list(isAdmin()?state.adminData?.profiles:state.workspace?.pendingProfiles).find(p=>p.id===el.dataset.id&&p.status==='pending');
  if(!selected)return;
  state.selectedPendingUid=selected.id;
  state.selectedPendingRole=selected.accountIntent==='vendor'?(isAdmin()?'tenantAdmin':'tenantStaff'):'customer';
  state.notice='Selected '+selected.email+'. Firebase email verification is required before role assignment.';
  state.error='';draw();
  const input=document.querySelector('#v3-role-form [name=uid]');if(input)input.focus();
  return;
 }
 if(operation==='send-verification'){
  if(!auth.currentUser)return;
  try{
    await reload(auth.currentUser);
    if(auth.currentUser.emailVerified){state.notice='Your email is verified. Refresh your role status.';draw();return;}
    await sendEmailVerification(auth.currentUser);
    state.notice='Verification email sent to '+auth.currentUser.email+'. Open the link in your inbox and return to refresh your status.';
    state.error='';
  }catch(err){state.error='Unable to send verification email: '+(err?.message||String(err));}
  draw();return;
 }
 if(operation==='check-verification'){
  if(!auth.currentUser)return;
  try{
    await reload(auth.currentUser);
    await auth.currentUser.getIdToken(true);
    if(auth.currentUser.emailVerified){
      state.notice='Email verified. The cAdmin or Vendor Admin can now assign your V3 role.';
      await observe(auth.currentUser);
    }else{state.error='Email is still unverified. Open the verification link sent to your inbox.';draw();}
  }catch(err){state.error='Unable to refresh email verification: '+(err?.message||String(err));draw();}
  return;
 }
 if(operation==='choose-vendor'){if(!isAdmin()||!Object.hasOwn(state.tenantChoices,el.dataset.id))return;
  state.tenantId=el.dataset.id;state.customerId=null;state.view='orders';await refresh();return;}
 if(operation==='demo-status'||operation==='demo-seed'||operation==='demo-delete'){
  if(!isAdmin())return;
  if(operation==='demo-delete'&&prompt('Type DELETE DEMO DATA to confirm')!=='DELETE DEMO DATA')return;
  if(operation!=='demo-status'&&!confirm(operation==='demo-seed'?'Create sample data in V3 only?':'Delete only tagged sample V3 data?'))return;
  try{const r=await call('manageV3DemoData',{action:operation.replace('demo-',''),confirm:'v3-demo-20270101'});state.notice=JSON.stringify(r);}catch(e){state.error=e.message;}draw();return;
 }
 if(operation==='placeOrder'){
  const {lines}=cartSummary();if(!lines.length)return;
  if(!confirm(isCustomerPreview()?'Place this order for the selected customer? It will show Done by your signed-in name and role.':'Submit this order to your vendor?'))return;
  await execute('placeOrder',{lines,...(isCustomerPreview()?{customerId:state.customerId}: {})});return;
 }
 const map={acceptOrder:{orderId:el.dataset.id},draftPI:{orderId:el.dataset.id},issuePI:{piId:el.dataset.id},approvePI:{piId:el.dataset.id,...(isCustomerPreview()?{onBehalfCustomerId:state.customerId}: {})},draftInvoice:{piId:el.dataset.id},issueInvoice:{invoiceId:el.dataset.id}};
 if(map[operation]){if(!confirm(`Confirm ${operation.replace(/([A-Z])/g,' $1')}?`))return;await execute(operation,map[operation]);}
});
appRoot.addEventListener('change',async e=>{
 if(e.target.id==='v3-invite-role'){
   state.inviteEmail=e.target.closest('form')?.elements.namedItem('email')?.value||'';
   state.inviteRole=e.target.value;draw();return;
 }
  if(e.target.id==='v3-pending-role'){
   state.selectedPendingRole=e.target.value;state.error='';draw();return;
 }
 if(e.target.id==='v3-global-customer-select'){
  const record=isAdmin()?state.customerDirectory[e.target.value]:state.workspace?.customers?.[e.target.value];
  state.customerTab='edit';state.selectedGlobalCustomerId=record?.id||null;
  state.customerDraft=record?{...record}:null;
  state.customerVendorSelection=isAdmin()?(record?.vendorIds||[]):[state.tenantId].filter(Boolean);
  state.error='';draw();return;
 }
 if(e.target.id==='v3-top-portal'){
  const next=e.target.value;
  if(state.status!=='ready'||!portalOptions().includes(next))return;
  state.portal=next;state.customerDraft=null;state.view='home';state.menu=false;state.cart={};state.editingOrder=null;
  if(next!=='customer')state.customerId=null;
  await refresh();return;
 }
 if(e.target.id==='v3-customer-vendor'){
  if(state.role!=='customer'||!Object.hasOwn(state.tenantChoices,e.target.value))return;
  state.tenantId=e.target.value;state.cart={};state.editingOrder=null;state.view='home';
  await refresh();return;
 }
 if(e.target.id==='v3-vendor-select'||e.target.id==='v3-top-vendor'){
  if(!isAdmin()||state.status!=='ready')return;
  const selected=e.target.value||null;
  if(selected&&!Object.hasOwn(state.tenantChoices,selected))return;
  state.tenantId=selected;state.customerId=null;state.customerDraft=null;state.cart={};state.editingOrder=null;state.view='home';
  // Selecting a vendor scopes cAdmin data; it never changes portal identity.
  await refresh();return;
 }
 if(e.target.id==='v3-top-customer'){
  if(!elevated()||state.status!=='ready'||!state.tenantId)return;
  const selected=e.target.value||null;
  if(selected&&!Object.hasOwn(state.customerChoices,selected))return;
  state.customerId=selected;state.portal=selected?'customer':(isAdmin()?'cAdmin':'vendor');
  state.cart={};state.editingOrder=null;state.view='home';
  await refresh();return;
 }
});
let movingV3Nav=null;
appRoot.addEventListener('dragstart',e=>{
 if(!isAdminPortal()||!state.cAdminRearranging)return;
 const node=e.target.closest('.v3-nav-sort');
 if(!node)return;
 movingV3Nav=node.dataset.navId;
 e.dataTransfer?.setData('text/plain',movingV3Nav);
 if(e.dataTransfer)e.dataTransfer.effectAllowed='move';
});
appRoot.addEventListener('dragover',e=>{
 if(movingV3Nav&&e.target.closest('.v3-nav-sort'))e.preventDefault();
});
appRoot.addEventListener('drop',e=>{
 if(!movingV3Nav||!isAdminPortal())return;
 const node=e.target.closest('.v3-nav-sort');if(!node)return;
 e.preventDefault();
 const target=node.dataset.navId;
 void moveCAdminMenu(movingV3Nav,cAdminMenuOrder().indexOf(target));
 movingV3Nav=null;
});
appRoot.addEventListener('dragend',()=>{movingV3Nav=null;});
appRoot.addEventListener('invalid',e=>{
 const input=e.target,form=input.closest('form');
 if(form?.id!=='v3-customer-form')return;
 // Browser validity blocks submit events entirely; capture that failure too.
 const stage='browser-validation';
 const attemptId=state.customerAttemptId||'client';
 recordCustomerError(stage,{code:'input-invalid',message:'Check '+(input.closest('label')?.textContent?.trim().slice(0,45)||input.name||'field')+': '+input.validationMessage},attemptId);
 const banner=document.getElementById('v3-customer-invalid-message');
 if(banner){banner.textContent=state.error;banner.hidden=false;}
},true);
appRoot.addEventListener('submit',async e=>{e.preventDefault();const f=e.target,d=Object.fromEntries(new FormData(f).entries());
 if(isCustomerPreview()){state.error='Please use the customer portal buttons to record an assisted action.';draw();return;}
 if(f.id==='v3-login-form'){try{await signInWithEmailAndPassword(auth,d.email,d.password);}catch(err){state.error=err.message;draw();}return;}
 if(f.id==='v3-onboarding'){try{const user=auth.currentUser;if(!user)throw Error('Sign in required');const fields={displayName:d.displayName.trim(),phone:d.phone||'',organization:d.organization||'',requestedVendor:d.requestedVendor||'',accountIntent:d.accountIntent,uid:user.uid,email:user.email,status:'pending',createdAt:serverTimestamp()};await set(ref(db,`${ROOT}/profiles/${user.uid}`),fields);state.status='pending';state.profile=fields;state.notice='Profile submitted. An authorized administrator will assign your role.';}catch(err){state.error=err.message;}draw();return;}
 if(f.id==='v3-order-edit-form'){
  const original=state.workspace?.orders?.[d.orderId];if(!original)return;
  const lines=original.lines.map(l=>({productId:l.productId,quantity:Number(d['qty_'+l.productId])}));
  if(!confirm('Save this order amendment? Quantities and prices will be revalidated.'))return;
  await execute('updateOrder',{orderId:d.orderId,lines,reason:d.reason});state.editingOrder=null;return;
 }
 if(f.id==='v3-invite-user-form'){
  try{
    if(!['cAdmin','tenantAdmin'].includes(state.role))throw Error('Only cAdmin or Vendor Admin may invite users.');
    if(!state.tenantId||d.tenantId!==state.tenantId)throw Error('Select the vendor first.');
    if(d.role==='customer'&&!d.customerId)throw Error('Select an active customer for a Customer invitation.');
    const res=await call('manageV3Invitation',{action:'create',email:d.email,tenantId:d.tenantId,role:d.role,customerId:d.role==='customer'?d.customerId:null});
    state.inviteEmail='';await refresh();state.notice='Invitation saved for '+res.email+'. Ask the user to sign up or sign in and verify this email; their role will activate automatically.';
    state.error='';draw();
  }catch(err){state.error='Unable to invite user: '+(err?.message||String(err));draw();}
  return;
 }
  if(f.id==='v3-role-form'){try{
  state.selectedPendingUid=d.uid;
  state.selectedPendingRole=d.role;
  if(isAdmin()&&state.adminData?.verification?.[d.uid]?.emailVerified===false)
    throw Error('The selected user must verify their Firebase email first. Ask them to sign in using My Profile and send a verification email.');

  if(!state.tenantId||d.tenantId!==state.tenantId)throw Error('Select the same vendor in the top header before assigning roles.');
  if(d.role==='customer'&&!d.customerId)throw Error('Select an existing customer from this vendor.');
  await call('assignV3UserRole',{uid:d.uid,tenantId:d.tenantId,role:d.role,customerId:d.role==='customer'?d.customerId:null});
  await refresh();
  state.selectedPendingUid=null;state.selectedPendingRole=null;
  state.notice='User assigned securely to '+d.tenantId+' as '+d.role+'.';
  state.error='';draw();
 }catch(err){state.error='Unable to assign role: '+(err?.message||String(err));draw();}return;}
 if(f.id==='v3-edit-vendor-form'){
  if(!isAdmin()||!state.vendorEditId)return;
  try{
   await call('manageV3Tenant',{action:'update',tenantId:state.vendorEditId,name:d.name});
   state.vendorEditId=null;await refresh();
   state.notice='Vendor name updated; vendor ID and history preserved.';state.error='';draw();
  }catch(err){state.error='Unable to edit vendor: '+(err?.message||String(err));draw();}
  return;
 }
 if(f.id==='v3-edit-user-form'){
  if(state.editingUserId!==d.uid)return;
  const target=state.managedUsers.find(u=>u.uid===d.uid&&u.tenantId===state.tenantId);
  if(!target)return;
  try{
   await call('manageV3Lifecycle',{action:'editUser',kind:'user',tenantId:state.tenantId,id:d.uid,
     displayName:d.displayName,phone:d.phone,organization:d.organization});
   state.editingUserId=null;await refresh();state.notice='User profile updated.';state.error='';draw();
  }catch(err){state.error='Unable to edit user: '+(err?.message||String(err));draw();}
  return;
 }
 if(f.id==='v3-vendor-details-form'){
  if(!isAdmin()||!state.vendorDetailId)return;
  try{
    await call('manageV3Tenant',{action:'saveDetails',tenantId:state.vendorDetailId,details:d});
    state.vendorDetails={...state.vendorDetails,...d};
    state.notice='Vendor details saved successfully.';state.error='';draw();
  }catch(err){state.error='Unable to save vendor details: '+(err?.message||String(err));draw();}
  return;
 }
 if(f.id==='v3-vendor-upload-form'){
  if(!isAdmin()||!state.vendorDetailId)return;
  const file=f.elements.namedItem('file')?.files?.[0];
  if(!file)return;
  if(file.size>4*1024*1024){state.error='Attachment must be 4 MB or smaller.';draw();return;}
  try{
    const encoded=await new Promise((resolve,reject)=>{
      const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=()=>reject(reader.error);reader.readAsDataURL(file);
    });
    await call('manageV3Tenant',{action:'uploadFile',tenantId:state.vendorDetailId,category:d.category,
      name:file.name,contentType:file.type,byteLength:file.size,base64:encoded});
    const response=await call('manageV3Tenant',{action:'getDetails',tenantId:state.vendorDetailId});
    state.vendorFiles=response.files||{};state.notice='Vendor attachment uploaded privately.';state.error='';draw();
  }catch(err){state.error='Unable to upload attachment: '+(err?.message||String(err));draw();}
  return;
 }
 if(f.id==='v3-create-vendor'){try{
  const name=String(d.name||'').trim();
  if(name.length<2||name.length>120)throw Error('Enter a vendor name between 2 and 120 characters.');
  const slug=name.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,58)||'vendor';
  const tenantId=String(d.tenantId||'').trim()||slug+'-'+uid().slice(0,8);
  if(!/^[A-Za-z0-9_-]{1,96}$/.test(tenantId))throw Error('Vendor ID may contain only letters, numbers, hyphens, and underscores.');
  await call('manageV3Tenant',{action:'create',tenantId,name});
  state.error='';
  await refresh();
  state.notice='Vendor '+name+' created. Status: Pending. Select Activate when ready.';
  draw();
 }catch(err){state.error='Unable to create vendor: '+(err?.message||String(err));draw();}return;}
 if(f.id==='v3-customer-form'){
  if(state.customerSaving)return;
  const attemptId=state.customerAttemptId||uid().slice(0,12);
  state.customerAttemptId=attemptId;
  let stage='validate-form';
  const editing=state.customerTab==='edit';
  const payload={...d,name:String(d.name||'').trim(),email:String(d.email||'').trim(),
    website:String(d.website||'').trim(),phone:String(d.phone||'').trim()};
  const selected=Array.from(f.querySelectorAll('[name="vendorIds"]:checked'),input=>input.value);
  const existingLinks=isAdmin()&&editing?(state.customerDirectory[payload.id]?.vendorIds||[]):[];
  const vendorIds=editing?[...new Set([...existingLinks,...selected])]:[];
  state.customerDraft=payload;state.customerVendorSelection=vendorIds;
  state.error='';state.customerLastError=null;state.notice='';
  if((!editing&&!payload.name)||payload.name.length>160){
    recordCustomerError(stage,{code:'customer-name',message:editing?'Customer name cannot exceed 160 characters.':'Enter a customer name (maximum 160 characters).'},attemptId);draw();return;
  }
  if(payload.id&&!/^[A-Za-z0-9_-]{1,128}$/.test(payload.id)){
    recordCustomerError(stage,{code:'customer-id',message:'Customer ID may contain only letters, numbers, hyphens or underscores.'},attemptId);draw();return;
  }
  if(payload.website&&!payload.website.startsWith('https://')){
    recordCustomerError(stage,{code:'website-https',message:'Website must use HTTPS.'},attemptId);draw();return;
  }
  if(editing&&!payload.id){recordCustomerError(stage,{code:'customer-selection',message:'Select an existing customer in Edit Customer.'},attemptId);draw();return;}
  if(isAdmin()&&vendorIds.length>30){
    recordCustomerError(stage,{code:'vendor-selection',message:'Choose up to 30 active vendors.'},attemptId);draw();return;
  }
  if(!isAdmin()&&(!manager()||!state.tenantId)){
    recordCustomerError(stage,{code:'vendor-context',message:'Select your assigned vendor before saving.'},attemptId);draw();return;
  }
  if(!payload.id)payload.id=uid();
  state.customerDraft={...payload};
  const startTenant=state.tenantId;
  state.customerSaving=true;
  try{
    let result;
    stage='firebase-write';
    if(isAdmin()){
      const globalExists=!!state.customerDirectory[payload.id];
      if(editing&&!globalExists){
        if(!startTenant||!state.workspace?.customers?.[payload.id])
          throw Error('Choose the vendor containing this existing customer, or select a global customer from the directory.');
        const saved=await commerce('saveCustomer',payload,startTenant);
        if(!saved?.ok)throw Error('Vendor customer details were not saved.');
        result=await call('manageV3CustomerVendors',{action:'assign',customerId:payload.id,
          vendorIds,sourceTenantId:startTenant});
      }else{
        result=await call('manageV3CustomerVendors',{action:editing?'update':'create',
          customerId:payload.id,vendorIds,details:payload,diagnosticId:attemptId});
      }
    }else{
      result=await commerce('saveCustomer',payload,startTenant);
    }
    if(!result?.ok)throw Error('Firebase did not confirm that the customer was saved.');
    stage='refresh-customer-list';
    try{await refresh();}catch(refreshError){console.warn('Customer saved but list refresh failed',refreshError.code||refreshError.message);}
    const savedId=result.customerId||result.id||payload.id;
    const savedCustomer=isAdmin()?state.customerDirectory?.[savedId]:state.workspace?.customers?.[savedId];
    state.customerDraft=savedCustomer?{...savedCustomer}:{...payload,id:savedId};
    state.customerVendorSelection=result.vendorIds||[];state.selectedGlobalCustomerId=savedId;
    state.customerTab='edit';state.customerSaving=false;
    state.customerAttemptId=null;state.customerLastError=null;
    state.notice='Customer '+(editing?'updated':'created')+' successfully. Vendor assignments: '+
      (result.vendorIds?.length??(isAdmin()?0:1))+'. Customer ID: '+savedId+
      (!editing&&isAdmin()?'. You can now edit details and assign vendors.':'');
    state.error='';draw();
  }catch(err){
    recordCustomerError(stage,err,attemptId);
    state.notice='';state.customerSaving=false;draw();
  }
  return;
 }
 const forms={'v3-supplier-form':'saveSupplier','v3-product-form':'saveProduct','v3-customer-form':'saveCustomer','v3-pricing-form':'savePricing','v3-payment-form':'reconcilePayment','v3-tax-form':'configureTax'};const action=forms[f.id];if(!action)return;
 const payload={...d};if(!payload.id)delete payload.id;
 if(action==='saveProduct'){payload.mrp=Number(d.mrp);payload.salePrice=d.salePrice===''?payload.mrp:Number(d.salePrice);payload.taxPercent=Number(d.taxPercent||0);payload.stock=Number(d.stock||0);payload.active=d.active==='true';}
 if(action==='savePricing'){payload.defaultDiscountPercent=Number(d.defaultDiscountPercent||0);const existing=state.workspace?.pricing?.[d.customerId]?.productDiscounts||{};payload.productDiscounts={...existing};if(d.productId)payload.productDiscounts[d.productId]=Number(d.productDiscount||0);delete payload.productId;delete payload.productDiscount;}
 if(action==='reconcilePayment'){payload.amount=Number(d.amount);payload.receivedAt=new Date(d.receivedAt+'T12:00:00Z').toISOString();}
 await execute(action,payload);
});
draw();
supportWidget=mountV3Support({getUser:()=>auth.currentUser,isAdmin:()=>state.role==='cAdmin'&&state.status==='ready',invoke:(action,data)=>call('manageV3Support',{action,...data})});
