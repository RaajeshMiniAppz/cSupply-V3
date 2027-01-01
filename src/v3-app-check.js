import {initializeAppCheck,ReCaptchaEnterpriseProvider} from 'firebase/app-check';

// App Check is configured per Firebase app; the public reCAPTCHA Enterprise site key
// must be provided at build time. Never put service-account credentials in Vite env.
let activated=false;
export function configureV3AppCheck(app,siteKey){
 const key=typeof siteKey==='string'?siteKey.trim():'';
 if(!key)return false;
 if(activated)return true;
 try{
  initializeAppCheck(app,{provider:new ReCaptchaEnterpriseProvider(key),isTokenAutoRefreshEnabled:true});
 }catch(err){
  if(err?.code!=='appCheck/already-initialized')throw err;
 }
 activated=true;
 return true;
}
