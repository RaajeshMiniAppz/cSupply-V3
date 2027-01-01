import {resolveAuthorization,explainV3AccessError} from './v3-access.js';
import {initializeApp,getApps,getApp} from 'firebase/app';
import {getAuth,onAuthStateChanged,signInWithEmailAndPassword,signOut,sendPasswordResetEmail,GoogleAuthProvider,signInWithPopup} from 'firebase/auth';
import {getDatabase,ref,get,set,serverTimestamp} from 'firebase/database';
import {firebaseConfig} from './firebase.js';
import {v3Path} from './config.js';
import {validateV3Profile,v3ProfilePath} from './v3-onboarding.js';

// All remote RTDB requests in this module are confined to the designated V3 root.
// An email match, role preview, or client-controlled membership object NEVER grants admin rights.
const app=getApps().some(a=>a.name==='csupply-v3')?getApp('csupply-v3'):initializeApp(firebaseConfig,'csupply-v3');
export const auth=getAuth(app);
const db=getDatabase(app);
const membershipKey=uid=>{if(!/^[A-Za-z0-9_-]{1,128}$/.test(uid))throw Error('Invalid user ID');return v3Path(`memberships/${uid}`)};
const tenantKey=tenantId=>{if(!/^[A-Za-z0-9_-]{1,96}$/.test(tenantId))throw Error('Invalid tenant ID');return v3Path(`tenants/${tenantId}/catalog`)};
export const allowedRoles=Object.freeze(['customer','tenantStaff','tenantAdmin','superAdmin']);
export function observeV3Auth(onChange){
  let generation=0;
  let isSubscribed=true;
  const unsubscribe=onAuthStateChanged(auth,async user=>{
    const currentGeneration=++generation;
    const emit=value=>{if(isSubscribed&&currentGeneration===generation)onChange(value);};
    if(!user){emit({status:'signed-out',user:null,role:null,tenantId:null});return;}
    emit({status:'loading',user,role:null,tenantId:null});
    try{
      const token=await user.getIdTokenResult();
      // Admin identities get their role solely from a verified email and signed custom claim.
      const isAdmin=user.emailVerified===true&&token.claims.csupplyV3SuperAdmin===true;
      // On a fresh V3 account, collect profile details before checking membership.
      // This must NOT depend on records in prior cSupply versions.
      const profileSnapshot=await get(ref(db,v3ProfilePath(user.uid)));
      if(!profileSnapshot.exists()){
        emit({status:'profile-required',user,role:null,tenantId:null});
        return;
      }
      const snap=isAdmin?null:await get(ref(db,membershipKey(user.uid)));
      const access=resolveAuthorization({user,claims:token.claims,membership:snap?.val()});
      emit({...access,user,profile:profileSnapshot.val()});
    }catch(err){emit({status:'error',user,role:null,tenantId:null,error:explainV3AccessError(err)});}
  },err=>{if(isSubscribed)onChange({status:'error',user:null,role:null,tenantId:null,error:err.message});});
  return ()=>{isSubscribed=false;generation++;unsubscribe();};
}
export async function loginWithGoogleV3(){const provider=new GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});return signInWithPopup(auth,provider)}
export async function loginV3(email,password){return signInWithEmailAndPassword(auth,email.trim(),password)}
export async function logoutV3(){return signOut(auth)}
export async function resetV3Password(email){return sendPasswordResetEmail(auth,email.trim())}
export async function loadV3Catalog(access){
  if(access?.status!=='ready'||!access.tenantId||access.role==='superAdmin')throw Error('A validated tenant membership is required');
  const snap=await get(ref(db,tenantKey(access.tenantId)));
  const raw=snap.val();
  return raw&&typeof raw==='object'?Object.entries(raw).slice(0,500).map(([id,x])=>({id,name:String(x?.name||''),price:Number(x?.price||0),unit:String(x?.unit||''),active:x?.active===true})).filter(x=>x.active&&x.name&&Number.isFinite(x.price)&&x.price>=0):[];
}

// Creates the first V3 profile only. Rules must enforce create-only and validate all fields.
// This is not a role assignment and does not create a tenant membership.
export async function registerV3Profile(formData){
 const user=auth.currentUser;if(!user)throw Error('Please sign in first.');
 const fields=validateV3Profile(formData);
 const path=ref(db,v3ProfilePath(user.uid));
 const previous=await get(path);
 if(previous.exists())throw Error('Your V3 profile already exists. Please refresh your session.');
 await set(path,{...fields,uid:user.uid,email:user.email||'',status:'pending',createdAt:serverTimestamp()});
 return {status:'pending'};
}
export async function refreshV3Session(){if(auth.currentUser)await auth.currentUser.getIdToken(true);}
