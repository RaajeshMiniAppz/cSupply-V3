export const CUSTOMER_VENDOR_ID=/^[A-Za-z0-9_-]{1,128}$/;
export function normalizeV3VendorIds(input,{allowEmpty=false}={}){
 if(!Array.isArray(input)||(!allowEmpty&&input.length<1)||input.length>30||
    new Set(input).size!==input.length||!input.every(x=>typeof x==='string'&&CUSTOMER_VENDOR_ID.test(x)))
    throw Error(allowEmpty?'Select up to 30 distinct vendors':'Select 1–30 distinct vendors');
 return input;
}
export function mergeV3CustomerVendorIds(existing,newlySelected){
 normalizeV3VendorIds(newlySelected,{allowEmpty:true});
 const result=[...new Set([...Object.keys(existing||{}),...newlySelected])];
 if(result.length>30)throw Error('Maximum 30 vendors per customer');
 return result;
}
