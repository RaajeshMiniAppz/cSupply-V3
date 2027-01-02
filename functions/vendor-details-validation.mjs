// Pure validation for cSupply V3 vendor legal/contact details and private attachments.
export const VENDOR_FILE_TYPES=Object.freeze({
 'image/jpeg':{ext:['jpg','jpeg'],magic:'jpeg'},
 'image/png':{ext:['png'],magic:'png'},
 'image/webp':{ext:['webp'],magic:'webp'},
 'application/pdf':{ext:['pdf'],magic:'pdf'},
 'application/vnd.openxmlformats-officedocument.wordprocessingml.document':{ext:['docx'],magic:'zip'},
 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':{ext:['xlsx'],magic:'zip'}
});
export const VENDOR_MAX_FILE_BYTES=4*1024*1024;
const clean=(v,max=160)=>typeof v==='string'?v.trim().slice(0,max+1):'';
function optional(v,max=160){const s=clean(v,max);if(s.length>max)throw Error('Value exceeds '+max+' characters');return s;}
function required(v,max=160){const s=optional(v,max);if(!s)throw Error('Vendor legal name is required');return s;}
export function validateVendorDetails(input){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Invalid vendor details');
 const out={
  legalName:required(input.legalName,160),
  tradeName:optional(input.tradeName,160),
  pan:optional(input.pan,10).toUpperCase(),
  gstin:optional(input.gstin,15).toUpperCase(),
  address1:optional(input.address1,200),
  address2:optional(input.address2,200),
  city:optional(input.city,100),
  state:optional(input.state,100),
  postalCode:optional(input.postalCode,15),
  country:optional(input.country,80)||'India',
  website:optional(input.website,250),
  email:optional(input.email,200).toLowerCase(),
  phone:optional(input.phone,30),
  alternatePhone:optional(input.alternatePhone,30),
  contactPerson:optional(input.contactPerson,120),
  notes:optional(input.notes,1000)
 };
 if(out.pan&&!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(out.pan))throw Error('PAN must contain five letters, four digits and one letter');
 if(out.gstin&&!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z][Z][0-9A-Z]$/.test(out.gstin))throw Error('Enter a valid 15-character GSTIN format');
 if(out.gstin&&out.pan&&out.gstin.slice(2,12)!==out.pan)throw Error('GSTIN must contain the same PAN');
 if(out.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(out.email))throw Error('Invalid email address');
 if(out.website){let url;try{url=new URL(out.website)}catch{throw Error('Website must be a valid HTTPS URL')}
  if(url.protocol!=='https:'||!url.hostname.includes('.')||url.username||url.password)throw Error('Website must use HTTPS');
  out.website=url.toString();
 }
 for(const key of ['phone','alternatePhone'])if(out[key]&&!/^\+?[0-9 ()-]{7,30}$/.test(out[key]))throw Error('Enter a valid contact number');
 if(out.country.toLowerCase()==='india'&&out.postalCode&&!/^[1-9][0-9]{5}$/.test(out.postalCode))throw Error('Indian PIN code must contain six digits');
 return out;
}
export function vendorFileName(name){
 const value=clean(name,150).replace(/[^A-Za-z0-9._-]/g,'_').replace(/^\.+/,'').slice(0,120);
 if(!value||value==='.')throw Error('Invalid attachment name');
 return value;
}
export function validateVendorFile({name,contentType,base64,byteLength}){
 const type=VENDOR_FILE_TYPES[contentType];
 if(!type)throw Error('Unsupported attachment type: use JPG, PNG, WebP, PDF, DOCX or XLSX');
 const fileName=vendorFileName(name);
 const ext=fileName.split('.').at(-1).toLowerCase();
 if(!type.ext.includes(ext))throw Error('Attachment extension and content type do not match');
 if(!Number.isInteger(byteLength)||byteLength<1||byteLength>VENDOR_MAX_FILE_BYTES)throw Error('Attachment must be 4 MB or smaller');
 if(typeof base64!=='string'||base64.length>Math.ceil(VENDOR_MAX_FILE_BYTES/3)*4+8||!/^[A-Za-z0-9+/]+={0,2}$/.test(base64))throw Error('Invalid attachment encoding');
 const binary=Buffer.from(base64,'base64');
 if(binary.length!==byteLength||binary.toString('base64')!==base64)throw Error('Attachment encoding or length mismatch');
 const m=type.magic;
 const ok=m==='jpeg'?binary.subarray(0,3).equals(Buffer.from([255,216,255])):
 m==='png'?binary.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):
 m==='webp'?binary.subarray(0,4).toString()==='RIFF'&&binary.subarray(8,12).toString()==='WEBP':
 m==='pdf'?binary.subarray(0,5).toString()==='%PDF-':
 m==='zip'?binary.subarray(0,4).equals(Buffer.from([80,75,3,4])):false;
 if(!ok)throw Error('Attachment content does not match the selected type');
 return {fileName,contentType,binary,byteLength};
}
