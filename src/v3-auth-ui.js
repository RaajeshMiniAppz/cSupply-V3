import {observeV3Auth,loginV3,loginWithGoogleV3,logoutV3,resetV3Password,loadV3Catalog,registerV3Profile,refreshV3Session} from './v3-auth.js';
export function attachV3AuthUI({onUpdate=()=>{}}={}){
 let access={status:'loading',role:null,tenantId:null};
 const getAccess=()=>access;
 observeV3Auth(v=>{access=v;onUpdate(v)});
 async function handleAuthAction(action,form){
   try{
     if(action==='login'){
       const email=String(form?.get('email')||'').trim();const pwd=String(form?.get('password')||'');
       if(!email||!pwd)throw Error('Email and password are required');
       await loginV3(email,pwd);
     }else if(action==='google'){await loginWithGoogleV3();}
     else if(action==='logout')await logoutV3();
     else if(action==='reset'){
       const email=String(form?.get('email')||'').trim();if(!email)throw Error('Enter your email address');
       await resetV3Password(email);
     }
     return {ok:true};
   }catch(e){return {ok:false,error:e.code==='auth/popup-closed-by-user'?'Google sign-in was cancelled.':e.code==='auth/popup-blocked'?'Your browser blocked the Google sign-in window. Allow pop-ups for this site and retry.':e.code==='auth/unauthorized-domain'?'This website domain is not authorized for Firebase sign-in. Contact your administrator.':e.code==='auth/operation-not-allowed'?'Google sign-in has not been enabled in Firebase Authentication.':e.code==='auth/account-exists-with-different-credential'?'This email already has another sign-in method. Sign in using that method first; account linking requires an administrator-approved workflow.':e.code?.startsWith('auth/')?'Sign-in could not be completed. Check your account or try again.':e.message};}
 }
 return {getAccess,handleAuthAction,loadV3Catalog,registerV3Profile,refreshV3Session};
}
