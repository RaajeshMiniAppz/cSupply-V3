import {V3_DATABASE, v3Path} from './config.js';
import {validateTenantId} from './demo-domain.js';

/**
 * Strictly opt-in READ-ONLY V3 adapter. Not imported by the demo UI.
 * Call only after Firebase Auth roles/rules and tenant membership have been validated.
 * Never use a role dropdown or a claimed tenantId as evidence of authorization.
 * No write methods are provided: no orders, invoices, payments or approvals here.
 */
export function createV3ReadOnlyApi({getIdToken, fetchImpl=globalThis.fetch, enabled=false}={}) {
  if (!enabled) throw new Error('V3 remote reads are disabled pending backend rules verification');
  if(typeof getIdToken!=='function' || typeof fetchImpl!=='function') throw new Error('Authenticated token source and fetch are required');
  const base=new URL(V3_DATABASE.databaseURL);
  if(base.protocol!=='https:' || base.hostname!=='csupply-fb75b-default-rtdb.asia-southeast1.firebasedatabase.app') throw new Error('Unexpected Firebase database');
  async function readTenantResource({tenantId, collection, key}={}) {
    const tenant=validateTenantId(tenantId);
    const permitted=new Set(['catalog','orders','documents','deliveries','payments']);
    if(!permitted.has(collection)) throw new Error('Collection is not allowlisted');
    if(key!==undefined && (typeof key!=='string' || !/^[A-Za-z0-9_-]{1,96}$/.test(key))) throw new Error('Invalid record key');
    const path=v3Path(`tenants/${tenant}/${collection}${key?'/'+key:''}`);
    const token=await getIdToken();
    if(typeof token!=='string' || token.length<30) throw new Error('Valid authenticated ID token required');
    const url=new URL(base);
    url.pathname=path+'.json';
    url.searchParams.set('auth',token);
    const response=await fetchImpl(url.toString(),{method:'GET',cache:'no-store',headers:{Accept:'application/json'},referrerPolicy:'no-referrer'});
    if(!response.ok) throw new Error(response.status===401||response.status===403?'Access denied by Firebase security rules':`V3 read failed (${response.status})`);
    return response.json();
  }
  return Object.freeze({readTenantResource});
}
