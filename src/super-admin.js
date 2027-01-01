// Isolated, immutable UI preview data. No admin action writes to RTDB.
export const ADMIN_SCREENS = Object.freeze([
 ['admin-home','Overview','layout-dashboard'],['admin-tenants','Vendors','store'],['admin-users','Users & Roles','users'],
 ['admin-approvals','Approvals','check-circle'],['admin-finance','Finance','wallet'],['admin-audit','Audit','shield'],['admin-settings','Settings','settings']
]);
export const ADMIN_FIXTURES=Object.freeze({
 vendors:[{id:'DEMO-VEN-001',name:'Example Supplies',status:'Active',users:8,orders:24},{id:'DEMO-VEN-002',name:'Demo Equipment Rentals',status:'Pending review',users:3,orders:6}],
 users:[{id:'DEMO-USER-01',name:'A. Customer',email:'example.customer@demo.invalid',role:'Customer',vendor:'Example Supplies',status:'Active'},
 {id:'DEMO-USER-02',name:'V. Operator',email:'operator@demo.invalid',role:'Vendor Staff',vendor:'Example Supplies',status:'Pending'},
 {id:'DEMO-USER-03',name:'V. Admin',email:'admin@demo.invalid',role:'Vendor Admin',vendor:'Demo Equipment Rentals',status:'Pending'}],
 approvals:[{id:'DEMO-APP-01',title:'New vendor onboarding',detail:'Demo Equipment Rentals',status:'Pending'},
 {id:'DEMO-APP-02',title:'Vendor Admin role request',detail:'Example Supplies',status:'Pending'}],
 finance:[{label:'Unissued drafts',value:'2'},{label:'Payments awaiting review',value:'3'},{label:'Disputed transactions',value:'1'}],
 audit:[{id:'DEMO-AUD-001',event:'Demo vendor registration requested',actor:'System fixture',when:'Example timestamp'},
 {id:'DEMO-AUD-002',event:'Demo role request submitted',actor:'System fixture',when:'Example timestamp'}]
});
export function isV3SuperAdmin(access){return access?.status==='ready' && access?.role==='superAdmin' && access?.user?.emailVerified===true;}
export function canOpenAdminWorkspace({access,demoMode}){return demoMode===true || isV3SuperAdmin(access);}
export function normalizeAdminScreen(key){return ADMIN_SCREENS.some(([k])=>k===key)?key:'admin-home';}
export function sanitizeAdminSearch(s){return String(s??'').slice(0,100).trim().toLowerCase();}
export function filterAdminRows(rows,search){const q=sanitizeAdminSearch(search);return q?rows.filter(r=>Object.values(r).some(v=>String(v).toLowerCase().includes(q))):rows;}
