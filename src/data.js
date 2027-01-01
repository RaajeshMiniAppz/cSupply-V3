export const products = [
 {id:'P-101',name:'Safety Helmet',category:'Safety',tag:'Purchase',unit:'piece',price:499,stock:184,emoji:'⛑️',color:'#fff1cc',desc:'Adjustable protective helmet for daily site operations.'},
 {id:'P-102',name:'Heavy-Duty Work Gloves',category:'Safety',tag:'Purchase',unit:'pair',price:349,stock:96,emoji:'🧤',color:'#edf1f4',desc:'Durable abrasion-resistant work gloves.'},
 {id:'P-103',name:'Cement 50 kg',category:'Materials',tag:'Purchase',unit:'bag',price:420,stock:480,emoji:'🏗️',color:'#f4eee0',desc:'General construction cement, supplied by the bag.'},
 {id:'P-104',name:'Portable Generator',category:'Equipment',tag:'Rental',unit:'day',price:4500,stock:12,emoji:'⚡',color:'#fff2db',desc:'10 kVA generator available for day-based rental.'},
 {id:'P-105',name:'Scaffolding Set',category:'Equipment',tag:'Rental',unit:'week',price:1200,stock:25,emoji:'🪜',color:'#e9f0f6',desc:'Modular scaffolding set for temporary use.'},
 {id:'P-106',name:'Rebar 12 mm',category:'Materials',tag:'Purchase',unit:'piece',price:98,stock:550,emoji:'🔩',color:'#ecf0f3',desc:'Reinforcement steel bar, 12 mm.'},
 {id:'P-107',name:'Concrete Mixer',category:'Equipment',tag:'Rental',unit:'day',price:2800,stock:8,emoji:'🛠️',color:'#fff0e9',desc:'120 L portable concrete mixer.'},
 {id:'P-108',name:'Industrial Mask Pack',category:'Safety',tag:'Purchase',unit:'pack',price:260,stock:150,emoji:'😷',color:'#ebf8f4',desc:'Disposable respiratory protection.'},
];
export const demoOrders = [
 {id:'DEMO-ORD-0001',date:'29 Dec 2026',status:'In transit',product:'Safety Helmet',quantity:12,total:5988,progress:3,documents:[{name:'Order summary',type:'summary'}]},
 {id:'DEMO-ORD-0002',date:'23 Dec 2026',status:'Awaiting review',product:'Scaffolding Set',quantity:1,total:3600,progress:1,documents:[{name:'Proforma preview',type:'proforma'}]},
 {id:'DEMO-ORD-0003',date:'18 Dec 2026',status:'Delivered',product:'Work Gloves',quantity:10,total:3490,progress:4,documents:[{name:'Order summary',type:'summary'}]},
];
export const demoBills = [
 {id:'DEMO-PI-0002',order:'DEMO-ORD-0002',type:'Proforma draft',status:'Requires review',total:3600,due:'—'},
 {id:'DEMO-INV-0001',order:'DEMO-ORD-0001',type:'Invoice',status:'Due',total:5988,due:'12 Jan 2027'},
 {id:'DEMO-INV-0003',order:'DEMO-ORD-0003',type:'Invoice',status:'Paid',total:3490,due:'28 Dec 2026'},
];
