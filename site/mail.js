// Only match inbox links. Never derive a fetch URL or host permission from a bookmark.
const origin='https://mail.google.com';
const permission={origins:[origin+'/*']};
const consentKey='frontier.gmail.enabled';
export function mailbox(href){
 try{
  const u=new URL(href);
  if(u.origin!==origin||u.username||u.password||u.search||!['','#inbox'].includes(u.hash))return null;
  const match=/^\/(?:mail(?:\/u\/([0-9]{1,2}))?\/?)?$/.exec(u.pathname);
  return match?Number(match[1]??0):null;
 }catch{return null}
}
// Restrict title checks to the actual inbox route. Other tabs may display message subjects.
export function tabUnread(tab,account){
 if(!Number.isInteger(account)||tab.discarded||tab.frozen||tab.status!=='complete'||tab.pendingUrl||mailbox(tab.url)!==account)return null;
 if(new URL(tab.url).hash!=='#inbox')return null;
 const m=/^(?:Inbox|收件箱|收件匣|受信トレイ|받은편지함|Posteingang|Boîte de réception|Recibidos)(?:\s*[(（]([0-9]+(?:,[0-9]{3})*)\+?[)）])?\s+[-–—]\s+[^@\s]+@[^@\s]+\s+[-–—]\s+.+$/iu.exec((tab.title||'').trim());
 if(!m)return null;
 return m[1]?Number(m[1].replaceAll(',',''))>0:false;
}
export function feedUnread(xml){
 const header=xml.split(/<(?:entry|summary|content)\b/i,1)[0];
 if(!/^\s*(?:<\?xml[^>]*\?>\s*)?<feed\b[^>]*>/i.test(header)||/<!--|<!\[CDATA\[|<!DOCTYPE/i.test(header))return null;
 if(/<\/feed\s*>[\s\S]*<fullcount>|<fullcount>[\s\S]*<fullcount>/i.test(header))return null;
 const m=/<fullcount>\s*(\d+)\s*<\/fullcount>/i.exec(header);
 return m?Number(m[1])>0:null;
}
export async function readFeed(signal,request=fetch){
 const response=await request('https://mail.google.com/mail/feed/atom',{
  signal,cache:'no-store',credentials:'include',redirect:'error',referrerPolicy:'no-referrer'
 });
 if(!response.ok||!response.body||!/^(?:text|application)\/(?:atom\+xml|xml)(?:;|$)/i.test(response.headers.get('Content-Type')||'')){
  await response.body?.cancel().catch(()=>{});
  return null;
 }
 const reader=response.body.getReader(),decoder=new TextDecoder();
 let header='';
 try{
  while(header.length<8192){
   const {value,done}=await reader.read();
   if(done)break;
   header+=decoder.decode(value.subarray(0,8192-header.length),{stream:true});
   if(/<\/fullcount>|<entry\b/i.test(header))break;
  }
  return feedUnread(header);
 }finally{await reader.cancel().catch(()=>{})}
}
export async function unreadSource(tabs,account,feed){
 const seen=tabs.map(t=>tabUnread(t,account)).filter(v=>v!==null);
 if(seen.length){
  if(seen.some(v=>v!==seen[0]))return {unread:false,status:'收件箱状态不一致，暂不提示'};
  return {unread:seen[0],status:'已核对 Gmail 收件箱'};
 }
 if(account===0){
  const unread=await feed();
  if(typeof unread==='boolean')return {unread,status:'已核对 Gmail 订阅'};
 }
 return {unread:false,status:'请在本浏览器打开对应的 Gmail 收件箱'};
}
export function gmailMonitor(){
 const api=globalThis.chrome;
 const available=location.protocol==='chrome-extension:'&&!!api?.permissions&&!!api?.tabs;
 let enabled=false,account=null,poll,sequence=0,controller,queued;
 const observed=new Set();
 const nodes=()=>document.querySelectorAll('a[data-link]');
 function display(unread,status){
  for(const a of nodes()){
   const mail=mailbox(a.href);
   const flag=unread&&enabled&&account!==null&&mail===account;
   a.classList.toggle('unread',flag);
   if(flag)a.setAttribute('aria-description','收件箱有未读邮件');
   else a.removeAttribute('aria-description');
  }
  const toggle=document.getElementById('gmail-toggle');
  if(toggle){toggle.checked=enabled;toggle.disabled=!available}
  const message=document.getElementById('mail-state');
  if(message)message.textContent=!available?'仅 Chrome 扩展支持。网页预览不访问邮箱。':
   !enabled?'未启用。无可靠计数时不亮点。':status+(unread?' · 有未读邮件':status?.startsWith('已核对')?' · 无未读邮件':'');
 }
 function stop(){
  sequence++;controller?.abort();clearTimeout(poll);clearTimeout(queued);
 }
 async function refresh(reset=true){
  stop();
  const request=sequence;
  const shortcut=document.querySelector('#post a');
  account=shortcut?mailbox(shortcut.href):null;
  if(reset)display(false,'正在核对收件箱…');
  if(!available||!enabled)return;
  if(account===null)return display(false,'请将左上角快捷入口设为 Gmail 收件箱');
  if(document.hidden||!navigator.onLine)return display(false,'等待主页可见并联网');
  controller=new AbortController();
  const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(9000)]);
  try{
   const granted=await api.permissions.contains(permission);
   if(request!==sequence)return;
   if(!granted){disable();return}
   const tabs=await api.tabs.query({url:origin+'/mail/*'});
   if(request!==sequence)return;
   observed.clear();
   for(const tab of tabs)if(mailbox(tab.url)===account)observed.add(tab.id);
   const result=await unreadSource(tabs,account,()=>readFeed(signal));
   if(request===sequence)display(result.unread,result.status);
  }catch{
   if(request===sequence)display(false,'无法核对，请登录 Gmail 并打开收件箱');
  }finally{
   if(request===sequence)poll=setTimeout(()=>refresh(false),45000);
  }
 }
 function disable(){
  stop();observed.clear();enabled=false;display(false,'');
  try{localStorage.removeItem(consentKey)}catch{}
 }
 async function change(value){
  if(!available)return;
  try{
   if(!value){disable();await api.permissions.remove(permission);return}
   const granted=await api.permissions.request(permission);
   if(!granted)return disable();
   localStorage.setItem(consentKey,'1');enabled=true;await refresh();
  }catch{disable()}
 }
 function queue(){
  if(!enabled||document.hidden)return;
  stop();display(false,'正在核对收件箱…');
  queued=setTimeout(()=>refresh(),160);
 }
 if(available){
  try{enabled=localStorage.getItem(consentKey)==='1'}catch{}
  api.permissions.onRemoved.addListener(removed=>{if(removed.origins?.includes(permission.origins[0]))disable()});
  api.tabs.onUpdated.addListener((id,delta,tab)=>{
   if(!enabled||account===null||(!observed.has(id)&&mailbox(tab.url)!==account))return;
   if('title' in delta||'status' in delta||'url' in delta||'discarded' in delta||'frozen' in delta)queue();
  });
  api.tabs.onRemoved.addListener(id=>{if(observed.delete(id))queue()});
  window.addEventListener('storage',e=>{
   if(e.key===consentKey||e.key===null){enabled=e.newValue==='1';refresh()}
  });
  window.addEventListener('focus',()=>{if(enabled&&!document.hidden)refresh(false)});
  window.addEventListener('offline',()=>refresh());
  window.addEventListener('online',queue);
  document.addEventListener('visibilitychange',()=>refresh());
 }
 return {refresh,change};
}
