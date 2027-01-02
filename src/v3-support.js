/**
 * Floating support and cAdmin Support Task workspace.
 * Uses trusted App Check callables; no client RTDB or Storage writes.
 */
export function mountV3Support({getUser,isAdmin,invoke}){
 const state={visible:false,tab:'new',adminTab:'open',items:[],draft:'',busy:false,error:'',notice:'',loading:false};
 const el=(tag,cls,content)=>{
  const node=document.createElement(tag);
  if(cls)node.className=cls;
  if(content!==undefined)node.textContent=String(content);
  return node;
 };
 const button=(name,handler,cls='')=>{
  const node=el('button','v3-support-button '+cls,name);
  node.type='button';node.addEventListener('click',handler);return node;
 };
 const fab=button('✎  Support',()=>{
  state.visible=true;state.tab='new';state.error='';state.notice='';
  renderDialog();if(getUser())void refresh();
 },'v3-support-fab');
 fab.setAttribute('aria-label','Open support and corrections');
 document.body.append(fab);
 const overlay=el('div','v3-support-overlay');
 overlay.hidden=true;
 overlay.addEventListener('click',e=>{if(e.target===overlay)close()});
 document.body.append(overlay);
 document.addEventListener('keydown',e=>{
  if(!state.visible)return;
  if(e.key==='Escape'){e.preventDefault();close();return}
  if(e.key!=='Tab')return;
  const focusable=[...overlay.querySelectorAll('button:not([disabled]),textarea:not([disabled]),input:not([disabled])')];
  if(!focusable.length)return;
  const first=focusable[0],last=focusable[focusable.length-1];
  if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
  else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
 });
 function close(){state.visible=false;overlay.hidden=true;overlay.replaceChildren();fab.focus()}
 const notes=(holder)=>{
  if(state.error)holder.append(el('p','v3-support-alert',state.error));
  if(state.notice)holder.append(el('p','v3-support-success',state.notice));
 };
 const taskRow=(item,admin=false)=>{
  const box=el('article','v3-support-item');
  const head=el('div','v3-support-item-header');
  head.append(el('strong','',item.reporterName||'Signed-in user'));
  head.append(el('span','v3-support-pill '+(item.status==='closed'?'closed':''),item.status==='closed'?'Closed':'Open'));
  box.append(head);
  const description=el('p','v3-support-description',item.description);box.append(description);
  box.append(el('small','v3-support-meta',new Date(item.createdAt).toLocaleString()+' · '+(item.reporterRole||'User')+' · '+(item.page||'/v3/')));
  if(item.status==='closed'&&item.closedByName)
   box.append(el('small','v3-support-meta','Done by '+item.closedByName+' ('+(item.closedByRole||'cAdmin')+')'));
  if(item.attachments?.length){
   const files=el('div','v3-support-attachments');
   for(const file of item.attachments){
    files.append(button('📎 '+file.name,()=>void download(item.id,file),'v3-support-quiet'));
   }
   box.append(files);
  }
  if(admin&&item.status==='open'){
   const label=el('label','v3-support-complete');
   const check=el('input');check.type='checkbox';
   check.setAttribute('aria-label','Mark this support task done');
   check.addEventListener('change',async()=>{
    if(!check.checked)return;
    check.disabled=true;
    try{await invoke('complete',{id:item.id});state.notice='Support task moved to Closed.';state.error='';await refresh();}
    catch(e){state.error='Unable to complete task: '+(e?.message||String(e));check.checked=false;check.disabled=false;renderDialog();renderAdminNow()}
   });
   label.append(check,el('span','','Mark done'));
   box.append(label);
  }
  if(admin&&item.status==='closed'){
   box.append(button('Reopen',async()=>{
    try{await invoke('reopen',{id:item.id});state.notice='Task reopened.';state.error='';await refresh();}
    catch(e){state.error='Unable to reopen: '+(e?.message||String(e));renderDialog();renderAdminNow()}
   },'v3-support-quiet'));
  }
  return box;
 };
 const list=(status,admin=false)=>{
  const wrap=el('div','v3-support-scroll');
  wrap.setAttribute('role','list');
  wrap.setAttribute('aria-label',status==='open'?'Open items':'Closed items');
  const items=state.items.filter(x=>x.status===status);
  if(!items.length)wrap.append(el('p','v3-support-empty','No '+status+' support tasks.'));
  for(const item of items)wrap.append(taskRow(item,admin));
  return wrap;
 };
 async function download(taskId,file){
  try{
   const data=await invoke('download',{id:taskId,fileId:file.id});
   const binary=Uint8Array.from(atob(data.base64),c=>c.charCodeAt(0));
   const url=URL.createObjectURL(new Blob([binary],{type:'application/octet-stream'}));
   const link=document.createElement('a');link.href=url;link.download=data.name||file.name;
   document.body.append(link);link.click();link.remove();
   URL.revokeObjectURL(url);
  }catch(e){state.error='Unable to download attachment: '+(e?.message||String(e));renderDialog();renderAdminNow()}
 }
 const toBase64=file=>new Promise((resolve,reject)=>{
  const reader=new FileReader();
  reader.onload=()=>resolve(String(reader.result).split(',')[1]);
  reader.onerror=()=>reject(reader.error||Error('Unable to read attachment'));
  reader.readAsDataURL(file);
 });
 function newTaskForm(){
  const form=el('form','v3-support-form');
  const label=el('label','v3-support-field','Describe an error, correction or update');
  const textarea=el('textarea');textarea.name='description';textarea.required=true;
  textarea.minLength=3;textarea.maxLength=3000;textarea.rows=5;
  textarea.placeholder='What should be fixed or improved?';
  textarea.value=state.draft;
  textarea.addEventListener('input',()=>{state.draft=textarea.value});
  label.append(textarea);
  const attachLabel=el('label','v3-support-field','Attach screenshots or documents (optional)');
  const upload=el('input');upload.type='file';upload.multiple=true;
  upload.accept='.jpg,.jpeg,.png,.webp,.pdf,.docx,.xlsx';
  attachLabel.append(upload,el('small','','Up to five files, maximum 4 MB each.'));
  const submit=el('button','v3-button',state.busy?'Submitting…':'Submit support task');
  submit.type='submit';submit.disabled=state.busy;
  form.append(label,attachLabel,submit);
  form.addEventListener('submit',async e=>{
   e.preventDefault();
   if(state.busy)return;
   const description=textarea.value.trim(),files=[...upload.files];
   state.draft=description;state.error='';state.notice='';
   if(description.length<3){state.error='Enter at least three characters to describe the issue.';renderDialog();return}
   if(files.length>5||files.some(f=>f.size<1||f.size>4*1024*1024)){
    state.error='Select up to five files, each no larger than 4 MB.';renderDialog();return;
   }
   state.busy=true;submit.disabled=true;submit.textContent='Submitting…';
   try{
    const created=await invoke('create',{description,page:location.pathname});
    const errors=[];
    for(const file of files){
     try{await invoke('upload',{id:created.id,name:file.name,
      contentType:file.type||({'pdf':'application/pdf','docx':'application/vnd.openxmlformats-officedocument.wordprocessingml.document','xlsx':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}[file.name.split('.').pop().toLowerCase()]||''),byteLength:file.size,base64:await toBase64(file)})}
     catch(err){errors.push(file.name+': '+(err?.message||String(err)))}
    }
    state.draft='';state.tab='open';
    state.notice='Support task submitted.'+(errors.length?' Attachment uploads failed: '+errors.join('; '):'');
    await refresh();
   }catch(err){state.error='Unable to submit support task: '+(err?.message||String(err));renderDialog()}
   finally{state.busy=false;renderDialog()}
  });
  return form;
 }
 function renderDialog(){
  if(!state.visible){overlay.hidden=true;return}
  overlay.hidden=false;overlay.replaceChildren();
  const dialog=el('section','v3-support-dialog');
  dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');
  dialog.setAttribute('aria-labelledby','v3-support-heading');
  const head=el('div','v3-support-dialog-header');
  const title=el('h2','','Support & Corrections');title.id='v3-support-heading';
  head.append(title,button('×',close,'v3-support-close'));
  const tabs=el('div','v3-support-tabs');tabs.setAttribute('role','tablist');
  for(const [key,name] of [['new','New task'],['open','Open items'],['closed','Closed items']]){
   const tab=button(name,()=>{state.tab=key;state.error='';state.notice='';renderDialog();if(key!=='new'&&getUser())void refresh()},'v3-support-tab'+(state.tab===key?' selected':''));
   tab.setAttribute('role','tab');tab.setAttribute('aria-selected',state.tab===key?'true':'false');
   tabs.append(tab);
  }
  dialog.append(head,tabs);
  notes(dialog);
  if(!getUser())dialog.append(el('p','v3-support-alert','Sign in from My Profile to submit or view support tasks.'));
  else if(state.tab==='new')dialog.append(newTaskForm());
  else if(state.loading)dialog.append(el('p','v3-support-meta','Loading support items…'));
  else dialog.append(list(state.tab,false));
  overlay.append(dialog);
  const first=dialog.querySelector('button');if(first)first.focus();
 }
 async function refresh(){
  if(!getUser())return;
  state.loading=true;renderDialog();renderAdminNow();
  try{const r=await invoke('list',{});state.items=r.items||[];state.error=''}
  catch(e){state.error='Could not load support tasks: '+(e?.message||String(e))}
  finally{state.loading=false;renderDialog();renderAdminNow()}
 }
 function renderAdmin(root){
  if(!root)return;
  root.replaceChildren();
  if(!isAdmin()){root.append(el('p','v3-support-alert','Verified cAdmin access required.'));return}
  root.append(el('p','v3-help','Open tasks make up the action checklist. Mark done to move a task to Closed while retaining its history and files.'));
  const toolbar=el('div','v3-support-toolbar');
  for(const [tab,label] of [['open','Open'],['closed','Closed']]){
   const count=state.items.filter(x=>x.status===tab).length;
   toolbar.append(button(label+' ('+count+')',()=>{state.adminTab=tab;renderAdmin(root)},'v3-support-tab'+(state.adminTab===tab?' selected':'')));
  }
  toolbar.append(button('Refresh',()=>void refresh(),'v3-support-quiet'));
  root.append(toolbar);
  notes(root);
  if(state.loading)root.append(el('p','v3-help','Loading support tasks…'));
  else root.append(list(state.adminTab,true));
 }
 function renderAdminNow(){renderAdmin(document.getElementById('v3-support-admin-root'))}
 return {renderAdmin,refresh};
}
