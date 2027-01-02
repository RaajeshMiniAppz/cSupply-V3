/** Strict input normalization for V3 customer account details. */
const optional=(value,max,label)=>{
 const result=value==null?'':typeof value==='string'?value.trim():null;
 if(result===null||result.length>max)throw new Error(label+' must be '+max+' characters or fewer');
 return result;
};
export function normalizeV3Customer(payload,{allowBlankName=false}={}){
 if(!payload||typeof payload!=='object'||Array.isArray(payload))throw new Error('Invalid customer details');
 const name=optional(payload.name,160,'Customer name');
 if(!name&&!allowBlankName)throw new Error('Customer name is required');
 const email=optional(payload.email,160,'Customer email').toLowerCase();
 if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw new Error('Enter a valid customer email');
 const phone=optional(payload.phone,30,'Contact phone');
 if(phone&&!/^\+?[0-9 ()-]{7,30}$/.test(phone))throw new Error('Enter a valid customer contact number');
 const website=optional(payload.website,250,'Website');
 if(website){
  let url;try{url=new URL(website)}catch{throw new Error('Enter a valid HTTPS website')}
  if(url.protocol!=='https:'||url.username||url.password||!url.hostname.includes('.'))throw new Error('Website must be HTTPS');
 }
 const fields={name,email,phone,website,
  contactPerson:optional(payload.contactPerson,120,'Contact person'),
  address1:optional(payload.address1,200,'Address line 1'),
  address2:optional(payload.address2,200,'Address line 2'),
  city:optional(payload.city,100,'City'),
  state:optional(payload.state,100,'State'),
  postalCode:optional(payload.postalCode,20,'Postal code')};
 const status=payload.status||'active';
 if(!['active','inactive'].includes(status))throw new Error('Use Freeze, Archive or Restore to change a protected customer status');
 return {...fields,status};
}
export function customerSaveDecision(existing,details){
 if(existing&&['frozen','archived'].includes(existing.status))throw new Error('Customer is frozen or archived: restore before editing');
 const normalizedName=String(details?.name||'').trim();
 if(!normalizedName&&!existing?.name)throw new Error('Customer name is required to create a customer');
 return {...existing,...details,name:normalizedName||existing.name};
}
