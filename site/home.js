import {gmailMonitor} from './mail.js';
import {terminalMotion} from './motion.js';
import {terminal,terminalSites,terminalCount,terminalTime,siteOrder} from './terminal.js';
import {icon,keyIcon} from './icons.js';
import {radar} from './map.js';
import {locateOnce} from './location.js';
import {wallpaper} from './wallpaper.js';
import {defaults,validate,glyphs,engines,pathFor,webURL,syncSpaces,timerAction,switchTimer} from './model.js';
import {organizer} from './organizer.js';
const $=q=>document.querySelector(q), $$=q=>Array.from(document.querySelectorAll(q));
const by=id=>document.getElementById(id);
const key='frontier.hub.v1',panel=by('panel'),content=by('content');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let data=structuredClone(defaults),view='',notice,selection='',currentMonth=new Date(),pickSerial=0;
const form=by('query-form'),query=by('query');
function toast(message,undo){
 if(panel.open)panel.append(by('message'));
 by('message').textContent=message;
 if(undo){
  const button=document.createElement('button');
  button.textContent='撤销';
  button.onclick=()=>{by('message').classList.remove('visible');button.remove();undo()};
  by('message').append(button);
 }
 by('message').classList.add('visible');clearTimeout(notice);
 notice=setTimeout(()=>{by('message').classList.remove('visible');by('message').replaceChildren()},undo?5500:3200);
}
try{const value=localStorage.getItem(key);if(value)data=validate(JSON.parse(value))}catch{toast('无法读取主页数据，当前使用默认设置')}
function save(){
 try{localStorage.setItem(key,JSON.stringify(data));return true}
 catch{toast('浏览器未能保存更改，请导出备份');return false}
}
let audio;
function tickTone(kind='tap'){
 if(!data.sound)return;
 try{
  audio??=new AudioContext();
  function tone(start,end,length,volume,delay=0){
   const node=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime+delay;
   node.frequency.setValueAtTime(start,t);node.frequency.exponentialRampToValueAtTime(end,t+length*.72);
   gain.gain.setValueAtTime(.0001,t);gain.gain.linearRampToValueAtTime(volume,t+.009);
   gain.gain.exponentialRampToValueAtTime(.0001,t+length);
   node.connect(gain);gain.connect(audio.destination);node.start(t);node.stop(t+length+.005);
  }
  if(kind==='open'){
   tone(124,391,.36,.046);tone(790,1000,.16,.023,.22);tone(1480,1475,.26,.012,.39);
  }else if(kind==='close'){
   tone(580,135,.24,.037);tone(1160,732,.12,.018);
  }else tone(850,620,.105,.03);
 }catch{}
}
function openURL(url){
 if(!webURL(url)||!/^https?:\/\//i.test(url))return toast('网址格式无效');
 if(data.tab)window.open(url,'_blank','noopener,noreferrer');else location.assign(url);
}
function show(id,en,title,html){
 hideSearch();
 view=id;
 panel.dataset.view=id;
 by('section').textContent=en;
 by('panel-title').textContent=title;
 content.innerHTML=html;
 if(!panel.open)panel.showModal();
 content.scrollTop=0;
 content.querySelector('[autofocus]')?.focus();
}
function close(){panel.close()}
panel.addEventListener('close',()=>{if(!panel.open){view='';document.body.append(by('message'))}});
panel.addEventListener('click',e=>{if(e.target===panel){
 const rect=panel.getBoundingClientRect();
 if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)close();
}});
$$('[data-ico]').forEach(e=>e.innerHTML=icon(e.dataset.ico));
by('ticks').innerHTML=Array.from({length:180},(_,i)=>'<path transform="rotate('+i*2+')" stroke="#fbfbfc" opacity="'+(i%15===0?.86:.36)+'" stroke-width="'+(i%15===0?2.7:1.2)+'" d="M0 -280V-'+(i%15===0?303:i%5===0?293:285)+'"/>').join('');
const sections=[['sites','收藏','bookmark'],['todos','待办','task'],['spaces','工作区','network'],['notes','便签','note']];
by('wheel').innerHTML=sections.map(([cmd,name,pic],i)=>{
 const a=i*90-90;
 return '<button class="slice" data-go="'+cmd+'" style="--wedge:'+pathFor(a)+';--kx:'+(50+Math.cos(a*Math.PI/180)*33.1)+'%;--ky:'+(50+Math.sin(a*Math.PI/180)*33.1)+'%"><span class="slice-copy">'+icon(pic)+'<span>'+name+'</span></span></button>';
}).join('');
terminal();
const wallSearch=$('#wallpaper .quick-search');
for(const name of Object.keys(engines))wallSearch.querySelector('select').add(new Option(name,name));
const mapSearch=wallSearch.cloneNode(true);
$('#console .charge').after(mapSearch);
const mail=gmailMonitor();
document.body.dataset.layout=data.layout;
const scene=wallpaper();
const map=radar(toast,data.labels,data.layout,scene.place);
const motion=terminalMotion(map.tilt);
const editButton=i=>'<button class="edit" data-edit="'+i+'" aria-label="编辑 '+esc(data.sites[i][0])+'">'+icon('edit')+'</button>';
function anchor(i,inner,slot){
 const [name,url,glyph]=data.sites[i];
 const stock=defaults.sites[i];
 const pic=slot!==undefined&&stock&&stock[0]===name&&stock[1]===url&&stock[2]===glyph?keyIcon(slot):glyph;
 return '<a class="key" title="'+esc(name)+' · 右键编辑" data-link="'+i+'" rel="noopener noreferrer" href="'+esc(url)+'" target="'+(data.tab?'_blank':'_self')+'">'+(inner||'')+icon(pic)+'<b>'+esc(name)+'</b></a>';
}
function shortcuts(){
 terminalSites(data,anchor,editButton);
 const banners=[[11.9,7.65,14,1],[8.9,15.07,42,33.5],[60.1,7.65,8,66.8],[63.1,15.07,19,99.6]];
 by('banners').innerHTML=banners.map(([x,y,u,v],i)=>{
  const cut=i%2===0?17:6;
  const shape=i<2?'0 0,100% 0,'+(100-cut)+'% 100%,0 100%':'0 0,100% 0,100% 100%,'+cut+'% 100%';
  const style='--x:'+x+'rem;--y:'+y+'rem;--lag:'+(100+(i%2)*70)+'ms;--entry:'+(i<2?1:-1)+'rem;--cut:polygon('+shape+');--crop:'+u+'% '+v+'%';
  return '<article class="banner '+(i>1?'east':'west')+'" style="'+style+'">'+anchor(i,'<div class="art"></div>')+editButton(i)+'</article>';
 }).join('');
 const keys=[
 [10.9,23.6,4],[19.5,23.6,5],[14.5,32,6],[23.2,32,7],
 [64.95,23.6,8],[73.55,23.6,9],[61.25,32,'labels','地名','layer'],[69.95,32,'focus','开始专注','play']];
 by('rail').innerHTML=keys.map(([x,y,i,name,pic],j)=>{
  const style='--x:'+x+'rem;--y:'+y+'rem;--lag:'+(215+j%4*35)+'ms;--entry:'+(j<4?1:-1)+'rem';
  const inside=typeof i==='number'?anchor(i)+editButton(i):'<button class="key" data-go="'+i+'">'+icon(pic)+'<b>'+name+'</b></button>';
  return '<div class="rail-key" style="'+style+'">'+inside+'</div>';
 }).join('');
 renderFocus();
 renderLabels();
 mail.refresh();
}
const searchLayer=$('.search');
const outsideSearch=document.querySelectorAll('#screen > :not(.search)');
function hideSearch(){
 if(searchLayer.hidden)return;
 toggleEngine(false);searchLayer.hidden=true;
 outsideSearch.forEach(el=>el.inert=false);
 document.body.classList.remove('searching');
}
function search(){
 outsideSearch.forEach(el=>el.inert=true);
 searchLayer.hidden=false;document.body.classList.add('searching');query.focus();query.select();
}
searchLayer.addEventListener('click',e=>{if(e.target===searchLayer)hideSearch()});
function setEngine(){
 by('engine').textContent=data.engine;
 for(const bar of [mapSearch,wallSearch])bar.querySelector('select').value=data.engine;
 by('engines').innerHTML=Object.keys(engines).map(n=>'<button data-engine="'+n+'" aria-pressed="'+(data.engine===n)+'">'+n+'</button>').join('');
}
function chooseEngine(name){
 if(!Object.hasOwn(engines,name))return;
 data.engine=name;save();setEngine();
}
function toggleEngine(open){
 by('engine').setAttribute('aria-expanded',String(open));by('engines').hidden=!open;
}
by('engine').onclick=()=>toggleEngine(by('engines').hidden);
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#engine,#engines'))toggleEngine(false)});
function submitSearch(e){
 e.preventDefault();
 const input=e.currentTarget.querySelector('input');
 const q=input.value.trim();if(!q)return input.focus();
 const dest=webURL(q);
 if(!dest){
  data.recent=[q,...data.recent.filter(x=>x!==q)].slice(0,25);
  save();
 }
 openURL(dest||engines[data.engine]+encodeURIComponent(q));
 hideSearch();
 if(input!==query)input.select();
}
form.onsubmit=submitSearch;
for(const bar of [mapSearch,wallSearch]){
 bar.onsubmit=submitSearch;
 bar.querySelector('select').onchange=e=>{
  chooseEngine(e.target.value);
  bar.querySelector('input').focus();
 };
}
function focusSearch(){
 if(!searchLayer.hidden)return search();
 const scenic=document.body.classList.contains('scenic');
 if(!scenic&&data.layout==='ring')return search();
 if(scenic)scene.clean(false);
 const input=(scenic?wallSearch:mapSearch).querySelector('input');
 input.focus();input.select();
}
const digits=x=>String(x).padStart(2,'0');
function renderFocus(){
 const label=timerAction(data.timer),glyph=icon(data.timer.end?'pause':'play');
 by('focus-action').textContent=label;
 by('focus-icon').innerHTML=glyph;
 by('start-focus').classList.toggle('running',!!data.timer.end);
 const other=$('#rail [data-go="focus"]');
 if(other)other.innerHTML=glyph+'<b>'+label+'</b>';
}
function renderLabels(){
 by('labels-state').textContent=data.labels?'隐藏地名':'显示地名';
 for(const button of $$('[data-go="labels"]')){
  button.setAttribute('aria-pressed',String(data.labels));
  button.title=data.labels?'隐藏地图地名':'显示地图地名';
  button.setAttribute('aria-label',button.title);
 }
}
function setLabels(value){
 data.labels=value;map.setLabels(value);renderLabels();save();
}
let shownMinute;
function renderTime(force=true){
 const d=new Date(),h=d.getHours(),minute=d.getMinutes();
 const now=Math.floor(d.getTime()/60000),refresh=force||shownMinute!==now;
 if(refresh){
  shownMinute=now;
  by('clock').textContent=digits(h)+':'+digits(minute);
  by('date').textContent=d.getFullYear()+' / '+digits(1+d.getMonth())+' / '+digits(d.getDate());
  by('day-name').textContent='星期'+'日一二三四五六'[d.getDay()];
  by('day-progress').style.width=(h*60+minute)/14.4+'%';
  document.body.dataset.shade=data.shade==='auto'?(h>=18||h<6?'night':'light'):data.shade;
 }
 if(document.body.classList.contains('scenic'))scene.tick(d);
 if(!refresh&&!data.timer.end)return;
 const timer=data.timer;
 if(timer.end&&timer.end<=Date.now()){timer.left=0;timer.end=0;save();renderFocus();toast('本轮专注完成');tickTone()}
 const left=countdown(),t=digits(Math.floor(left/60))+':'+digits(left%60);
 by('timer-text').textContent=timer.end||left&&left!==timer.duration?t:'专注';
 if(refresh)terminalTime(d,by('clock').textContent);
 by('session').textContent=timer.end||left&&left!==timer.duration?t:timer.duration/60+' min';
 if(view==='timer'){
  for(const preset of $$('[data-length]'))preset.disabled=!!timer.end;
  by('dial-time').textContent=t;by('dial').style.setProperty('--progress',100*left/timer.duration+'%');
  by('timer-toggle').textContent=timerAction(timer);
 }
}
function draw(){
 const previousLayout=document.body.dataset.layout;
 document.body.dataset.layout=data.layout;map.setLayout(data.layout);
 document.body.classList.toggle('still',!data.effects);
 by('operator').textContent=data.username;
 document.body.dataset.avatar=data.avatar;
 const portrait=data.avatar==='admin'?'festival-f.jpg':data.avatar==='admin-m'?'festival-m.jpg':data.avatar==='classic'?'admin.png':data.avatar+'.png';
 document.body.style.setProperty('--portrait','url(assets/official/'+portrait+')');
 by('volume').innerHTML=icon(data.sound?'sound':'muted');
 by('volume').parentElement.setAttribute('aria-pressed',String(data.sound));
 map.setLabels(data.labels);
 renderTime();setEngine();shortcuts();countTodos();
 motion.configure(previousLayout!==data.layout);
}
function countTodos(){
 terminalCount(data);
 const count=data.todos.filter(x=>!x.done).length;
 const b=$('[data-go="todos"] .slice-copy');b.querySelector('.counter')?.remove();
 if(count)b.insertAdjacentHTML('beforeend','<span class="counter">'+count+'</span>');
}
function scenery(clean=false){
 hideSearch();
 tickTone(document.body.classList.contains('scenic')?'open':'close');
 scene.show(!document.body.classList.contains('scenic'));
 if(clean)scene.clean(true);
 motion.toggle();
}
by('restore').onclick=()=>scenery();
const action=(id,text,mode='')=>'<button class="btn '+mode+'" data-go="'+id+'">'+text+'</button>';
const row=(title,subtitle,ctrl)=>'<div class="line"><div><b>'+title+'</b><small>'+subtitle+'</small></div>'+ctrl+'</div>';
const check=(id,v,name)=>'<input type="checkbox" aria-label="'+name+'" id="'+id+'" '+(v?'checked':'')+'>';
function profile(){
 show('profile','OPERATOR  //  IDENTITY','管理员资料',
  '<div class="identity-preview"><div class="portrait"></div><div><small>ENDMIN</small><strong id="profile-name"></strong></div></div>'+
  row('头像','管理员资料卡','<select aria-label="头像" id="avatar"><option value="admin">嘉年华 · 女管理员</option><option value="admin-m">嘉年华 · 男管理员</option><option value="classic">管理员 · 原版</option><option value="perlica">佩丽卡</option><option value="chen">陈千语</option><option value="laevatain">莱万汀</option><option value="yvonne">伊冯</option></select>')+
  row('称呼','显示在管理员资料卡','<input type="text" aria-label="称呼" maxlength="16" id="username" value="'+esc(data.username)+'">')+
  '<div class="actions">'+action('close','完成','accent')+'</div>');
 by('profile-name').textContent=by('username').value;
 by('avatar').value=data.avatar;
 by('avatar').onchange=e=>{data.avatar=e.target.value;save();draw()};
 by('username').oninput=e=>{
  data.username=e.target.value.trim()||defaults.username;
  by('profile-name').textContent=by('operator').textContent=by('person').textContent=data.username;save();
 };
}
function settings(){
 show('settings','SYSTEM  //  PREFERENCES','终端设置',
  row('终端布局','横屏时可点击页底标志切换','<select aria-label="终端布局" id="layout"><option value="terminal">大地图</option><option value="ring">圆环</option></select>')+
  row('界面亮度','自动模式在 18 时至次日 6 时使用夜景','<select aria-label="界面亮度" id="shade"><option value="auto">跟随时间</option><option value="light">白天</option><option value="night">夜间</option></select>')+
  row('界面动效','动态壁纸、鼠标视差、菜单收放、宣传图轮播和地图脉冲',check('effects',data.effects,'界面动效'))+
  row('Gmail 未读提示','<span id="mail-state"></span>',check('gmail-toggle',false,'Gmail 未读提示'))+
  '<small class="caption mail-info">请在同一浏览器保持 Gmail 收件箱标签页打开。授权后读取收件箱标题中的未读数，无法确认时会尝试默认账号的 Gmail 订阅。仅在本机判断，不保存邮件。</small>'+
  row('新标签页打开','搜索结果与网站链接',check('tab',data.tab,'新标签页打开'))+
  row('本地数据','含收藏、工作区、阅读列表、搜索记录、待办与便签','<div class="actions">'+action('export','导出')+'<label class="btn">导入<input id="file" type="file" accept=".json" hidden></label></div>')+
  '<div class="actions">'+action('close','完成','accent')+'</div>');
 const toggle=by('gmail-toggle');
 toggle.onchange=()=>{toggle.disabled=true;mail.change(toggle.checked)};
 mail.refresh();
 by('layout').value=data.layout;by('shade').value=data.shade;
 for(const k of ['effects','tab','shade','layout'])by(k).onchange=e=>{
  data[k]=e.target.type==='checkbox'?e.target.checked:e.target.value;save();draw();
 };
 by('file').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  try{
   if(f.size>3000000)throw Error();
   const next=validate(JSON.parse(await f.text()));
   show('import','LOCAL  //  RESTORE','导入备份','<p>将替换当前主页数据。备份含 '+next.sites.length+' 个网站、'+next.spaces.length+' 个工作区、'+next.reading.length+' 篇阅读、'+next.todos.length+' 条待办与 '+next.note.length+' 字便签。</p><div class="actions">'+action('settings','取消')+'<button class="btn accent" id="confirm-import">确认替换</button></div>');
   by('confirm-import').onclick=()=>{data=next;draw();close();if(save())toast('已恢复备份')};
  }catch{toast('无法读取，请使用本站导出的有效 JSON 备份')}
 };
}
function backup(){
 const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
 a.href=url;a.download='枢纽主页备份-'+Date.now()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);
}
function sites(){
 show('sites','NETWORK  //  SHORTCUTS','网站收藏','<div class="organizer-lead"><span>前 10 个网站显示在主页</span>'+action('add','＋ 添加网站','accent')+'</div>'+
  '<input id="filter-sites" type="search" aria-label="筛选收藏" placeholder="按名称或域名筛选" autocomplete="off">'+
  '<div id="site-list"></div><p class="empty" id="no-sites" hidden>没有匹配的网站。</p>');
 const filter=by('filter-sites'),list=by('site-list');
 list.refresh=()=>{
  const order=siteOrder(data.layout,data.sites.length);
  const fixed=data.layout==='terminal';
  list.innerHTML=order.map((i,pos)=>{
   const [title,url,g]=data.sites[i];
   const moves=fixed&&i===4?'<small class="shortcut-position">左上角</small>':
    '<button class="minor" title="上移" data-shift="'+i+'" '+(pos===Number(fixed)?'disabled':'')+' aria-label="上移 '+esc(title)+'">↑</button><button class="minor" title="下移" data-shift="'+i+'" data-down '+(pos===order.length-1?'disabled':'')+' aria-label="下移 '+esc(title)+'">↓</button>';
   return '<div class="webrow"><a href="'+esc(url)+'" rel="noopener noreferrer" target="'+(data.tab?'_blank':'_self')+'">'+icon(g)+'<div><b>'+esc(title)+'</b><small>'+esc(new URL(url).hostname)+'</small></div></a>'+
   moves+'<button class="minor" data-edit="'+i+'" aria-label="修改 '+esc(title)+'">'+icon('edit')+'</button></div>';
  }).join('');
  filter.oninput();
 };
 filter.oninput=()=>{
  const q=filter.value.trim().toLowerCase();
  let matches=0;
  for(const item of list.children){
   item.hidden=!item.querySelector('a').textContent.toLowerCase().includes(q);
   if(!item.hidden)matches++;
   for(const shift of item.querySelectorAll('[data-shift]'))shift.hidden=!!q;
  }
  by('no-sites').hidden=matches>0;
 };
 list.refresh();
}
function edit(i){
 const [name,url,mark]=data.sites[i]||['','','globe'];
 const original=JSON.stringify(data.sites[i]);
 const changed=()=>original!==JSON.stringify(data.sites[i])||i>data.sites.length;
 selection=mark;
 show('edit','NETWORK  //  EDIT',name?'编辑网站':'添加网站','<form id="site-form">'+
 '<label class="field">名称<input type="text" id="link-name" value="'+esc(name)+'" required autofocus maxlength="28"></label>'+
 '<label class="field">网址<input type="text" inputmode="url" id="link-url" value="'+esc(url)+'" placeholder="https://example.com" required maxlength="2048"></label>'+
 '<div class="options">'+glyphs.map(k=>'<button type="button" data-glyph="'+k+'" aria-label="'+k+'" aria-pressed="'+(k===mark)+'">'+icon(k)+'</button>').join('')+'</div>'+
 '<div id="error" role="alert"></div><div class="actions">'+(name?'<button type="button" class="btn" id="remove-site">'+(i<10?'恢复默认':'删除网站')+'</button>':'')+'<button type="button" class="btn" data-go="sites">返回收藏</button><button class="btn accent" type="submit">保存</button></div></form>');
 if(name)by('remove-site').onclick=()=>{
  if(changed()){sites();return toast('该收藏已在其他标签页更新，请重新选择')}
  if(i<10)data.sites[i]=[...defaults.sites[i]];else data.sites.splice(i,1);
  syncSpaces(data,url,i<10?data.sites[i][1]:undefined);
  save();shortcuts();sites();
 };
 by('site-form').onsubmit=e=>{
  e.preventDefault();const title=by('link-name').value.trim(),address=webURL(by('link-url').value.trim());
  if(changed()){sites();return toast('收藏已在其他标签页更新，请重新选择')}
  if(!title||!address){by('error').textContent='请填写名称及有效的 HTTP 或 HTTPS 网站地址。';return}
  if(i>=80)return toast('收藏已满，请先整理');
  if(address.length>2048)return toast('网址过长');
  data.sites[i]=[title,address,selection];syncSpaces(data,url,address);
  if(save())toast('网站已保存');shortcuts();close();
 };
}
function addTask(text){
 if(!text.trim())return false;
 if(data.todos.length>=100){toast('待办已满');return false}
 data.todos.push({text:text.trim(),done:false});
 countTodos();return save();
}
function quickTask(){
 show('quickTask','AGENDA  //  CAPTURE','快速添加待办','<form class="inline" id="capture"><input autofocus required maxlength="120" aria-label="待办内容" placeholder="要做什么？"><button class="btn accent">添加</button></form>');
 by('capture').onsubmit=e=>{
  e.preventDefault();if(addTask(e.target.elements[0].value)){close();toast('已添加待办')}
 };
}
function finishTask(){
 const task=data.todos.find(t=>!t.done);
 if(!task)return;
 task.done=true;countTodos();save();
 toast('已完成「'+task.text.slice(0,22)+(task.text.length>22?'…':'')+'」',()=>{
  if(!data.todos.includes(task))return;
  task.done=false;save();countTodos();
  if(view==='todos')todos();
 });
}
function todos(){
 show('todos','AGENDA  //  TASKS','今日待办','<form id="new-task" class="inline"><input id="task-input" aria-label="添加待办" maxlength="120" placeholder="添加一项计划" required autofocus><button type="submit" class="btn accent">添加</button></form><div id="tasks"></div><div class="actions">'+action('clearDone','清除已完成')+'</div>');
 function list(){
  const next=data.todos.find(t=>!t.done);
  by('tasks').innerHTML=data.todos.map((t,i)=>'<div class="task"><label><input type="checkbox" data-check="'+i+'" '+(t.done?'checked':'')+'><span>'+esc(t.text)+'</span></label>'+
   (t.done?'':t===next?'<small class="priority">当前</small>':'<button class="minor" data-priority="'+i+'" aria-label="设为当前任务" title="设为当前任务">'+icon('star')+'</button>')+
   '<button class="minor" data-del="'+i+'" aria-label="移除待办">'+icon('clear')+'</button></div>').join('')||'<p class="empty">今天还没有安排。</p>';
  $('[data-go=clearDone]').hidden=!data.todos.some(t=>t.done);countTodos();
 }
 by('tasks').refresh=list;
 list();
 by('new-task').onsubmit=e=>{
  e.preventDefault();const input=by('task-input');if(!input.value.trim())return;
  if(addTask(input.value)){input.value='';list();input.focus()}
 };
 by('tasks').onchange=e=>{
  const i=e.target.dataset.check;if(i===undefined)return;
  data.todos[i].done=e.target.checked;save();list();
  by('tasks').querySelector('[data-check="'+i+'"]').focus({preventScroll:true});
 };
 by('tasks').onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.priority!==undefined)data.todos.unshift(...data.todos.splice(Number(b.dataset.priority),1));
  else data.todos.splice(Number(b.dataset.del),1);
  list();save();
 };
}
function notes(){
 show('notes','ARCHIVE  //  NOTES','随手便签','<textarea autofocus maxlength="12000" id="note" aria-label="随手便签" rows="8" placeholder="记下想法，自动保存在本机。"></textarea><div class="foot"><span id="save-status">仅保存在本机</span>'+action('copy','复制便签')+'</div>');
 by('note').value=data.note;
 by('note').oninput=e=>{data.note=e.target.value;by('save-status').textContent=save()?'已保存 · '+data.note.length+' / 12000':'保存失败，请导出备份'};
}
function countdown(){return data.timer.end?Math.max(0,Math.ceil((data.timer.end-Date.now())/1000)):data.timer.left}
function focusTimer(){
 show('timer','FOCUS  //  TIMER','专注计时','<div id="dial"><span id="dial-time"></span></div><div class="actions center">'+[5,15,25,45,60].map(m=>'<button class="btn" data-length="'+m+'" '+(data.timer.end?'disabled':'')+' aria-pressed="'+(data.timer.duration===m*60)+'">'+m+' 分</button>').join('')+'</div><div class="actions center"><button class="btn accent" id="timer-toggle"></button>'+action('resetTime','重置')+'</div>');
 by('timer-toggle').onclick=toggleFocus;
 renderTime();renderFocus();
}
function toggleFocus(){
 switchTimer(data.timer);save();
 if(view==='timer')focusTimer();
 else{renderTime();renderFocus()}
}
function calendar(){
 const year=currentMonth.getFullYear(),month=currentMonth.getMonth(),today=new Date();
 const pad=(new Date(year,month,1).getDay()+6)%7,days=new Date(year,month+1,0).getDate();
 show('calendar','SCHEDULE  //  CALENDAR','日历','<div class="calnav">'+action('prev','‹')+'<strong>'+year+' 年 '+(month+1)+' 月</strong>'+action('next','›')+'</div><div class="days">'+
 [...'一二三四五六日'].map(k=>'<small>'+k+'</small>').join('')+'<i></i>'.repeat(pad)+Array.from({length:days},(_,i)=>'<span class="'+(year===today.getFullYear()&&month===today.getMonth()&&i+1===today.getDate()?'today':'')+'">'+(i+1)+'</span>').join('')+'</div><div class="actions">'+action('today','回到今天')+action('todos','今日待办','accent')+'</div>');
}
function historyPanel(){
 show('history','SEARCH  //  RECENT','搜索记录',data.recent.length?data.recent.map((q,i)=>'<button class="result" data-recent="'+i+'">'+icon('history')+'<span>'+esc(q)+'</span></button>').join('')+'<div class="actions">'+action('clearRecent','清空记录')+'</div>':'<p class="empty">还没有搜索记录。这里仅显示从本页发起的搜索。</p>');
}
function mapPanel(){
 const here=map.current();
 show('map','NAVIGATION  //  MAP','地图与定位',
  '<div class="intro" id="region-state">当前区域　<span id="region-name">'+esc(map.name())+'</span>　·　<span id="zoom-level">'+here.zoom+'×</span></div>'+
  row('新标签页自动定位','每次打开时获取一次位置，不持续追踪。',check('auto-locate',data.autoLocate,'新标签页自动定位'))+
  '<p class="caption">主页不保存坐标。OpenFreeMap 会收到附近的图块请求，壁纸天气使用取整至 0.1° 的区域坐标查询 Open-Meteo。</p>'+
  '<div class="actions">'+action('local','离线外滩')+action('locate','定位到我','accent')+'</div>'+
  '<div class="cut"></div><form id="city" class="inline"><input required maxlength="72" id="place" aria-label="城市名称" placeholder="输入城市名，如北京"><button class="btn" type="submit">查找城市</button></form>'+
  '<div id="map-feedback" role="status"></div><div id="places"></div>'+
  '<div class="actions">'+action('resetMap','回到中心')+action('googleMap','在 Google 地图打开 ↗')+'</div>'+
  '<p class="caption">拖动平移，滚轮缩放。黄区按附近道路和水岸估算，仅作位置提示。城市名由 Open-Meteo 查询，外部地图会收到当前视图中心点。</p>');
 by('auto-locate').onchange=e=>{
  data.autoLocate=e.target.checked;save();
  if(!data.autoLocate)scene.locating(false);
 };
 by('city').onsubmit=async e=>{
  e.preventDefault();const term=by('place').value.trim();if(!term)return;
  by('places').innerHTML='';feedback('查找中…');const serial=++pickSerial;
  const current=()=>serial===pickSerial&&panel.open&&view==='map'&&by('city')===e.target;
  try{
   const response=await fetch('https://geocoding-api.open-meteo.com/v1/search?'+new URLSearchParams({name:term,count:6,language:'zh',format:'json'}),{signal:AbortSignal.timeout(9000),referrerPolicy:'no-referrer'});
   if(!response.ok)throw Error();
   const results=(await response.json()).results||[];
   if(!current())return;
   feedback('');
   results.forEach(place=>{
    if(!Number.isFinite(place.latitude)||!Number.isFinite(place.longitude)||Math.abs(place.latitude)>85.05||Math.abs(place.longitude)>180)return;
    const btn=document.createElement('button');btn.className='result';
    btn.innerHTML=icon('pin')+esc([...new Set([place.name,place.admin1,place.country].filter(Boolean))].join(' · '));
    btn.onclick=()=>jump({lat:place.latitude,lon:place.longitude,name:String(place.name).slice(0,28)});
    by('places').append(btn);
   });
   if(!by('places').childElementCount)feedback('没有找到可显示的城市，请换个名称。');
  }catch{if(current())feedback('城市查询暂不可用，请检查网络或使用离线外滩。')}
 };
}
function feedback(message){if(by('map-feedback'))by('map-feedback').textContent=message}
async function jump(point,fromPanel=true,automatic=false){
 const serial=++pickSerial;
 const source=fromPanel?by('city'):null;
 if(fromPanel)feedback('载入附近街道…');
 const ok=await map.select(point);
 if(serial!==pickSerial||fromPanel&&(!panel.open||view!=='map'||source!==by('city')))return;
 if(!fromPanel){
  if(ok&&!automatic&&!panel.open)toast('已定位到当前位置');
  return;
 }
 if(ok){close();toast('已切换至'+point.name)}else feedback('地图数据未能载入，可重试或使用离线地图。');
}
async function locate(automatic=false){
 const fromPanel=!automatic&&panel.open;
 const button=fromPanel?content.querySelector('[data-go="locate"]'):by('recenter');
 if(!button||button.disabled)return;
 const id=++pickSerial;
 const active=()=>id===pickSerial&&(automatic?data.autoLocate:!fromPanel||panel.open&&view==='map'&&content.querySelector('[data-go="locate"]')===button);
 const report=fromPanel?feedback:toast;
 button.disabled=true;
 button.setAttribute('aria-busy','true');
 if(automatic)scene.locating(true);
 else report('正在获取当前位置…');
 try{
  const [point]=await Promise.all([locateOnce(window.isSecureContext?navigator.geolocation:null),map.ready]);
  if(active())await jump(point,fromPanel,automatic);
 }catch(e){
  if(active()&&!automatic)report(e.message||'无法获取位置，请尝试手动选城市。');
 }finally{
  if(automatic)scene.locating(false);
  button.disabled=false;
  button.removeAttribute('aria-busy');
 }
}
function help(){
 show('help','FIELD GUIDE  //  CONTROLS','操作指南',
 row('搜索或直达','输入关键词或网址，按回车打开。点击引擎名切换 Google 和 Bing。','<kbd>/</kbd>')+
 row('风景时钟','收起菜单查看时间和天气，按 ← → 换壁纸。再按 Esc 返回。有面板时优先关闭面板。','<kbd>Esc</kbd>')+
 row('收藏与工作区','右键改网站，在收藏里调整顺序。工作区可以一次打开一组收藏。',icon('network'))+
 row('稍后阅读','粘贴链接保存到本机，读完后点对勾标为已读。',icon('reading'))+
 row('地图与定位','点击准星重新定位，点击位置名称切换城市或设置自动定位。地图获得焦点后按 Home 回中。',icon('compass'))+
 row('专注与任务','点时长设置计时，点开始专注直接启动。待办里点星标置顶，点地图下的任务即可完成。',icon('timer'))+
 row('资料与界面','点击头像编辑资料，齿轮调整界面与数据。页底标志切换布局。',icon('profile'))+
 '<p class="caption">独立制作的浏览器主页。地图由 OpenFreeMap、OpenMapTiles 和 OpenStreetMap 贡献者提供。城市查询使用 <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo ↗</a>。</p>');
}
const {spaces,reading}=organizer({state:()=>data,by,esc,show,save,toast,refreshCounts:countTodos});
const commands={
 search,layout:()=>{data.layout=data.layout==='terminal'?'ring':'terminal';save();draw()},
 settings,profile,sites,spaces,reading,todos,quickTask,finishTask,notes,calendar,timer:focusTimer,focus:toggleFocus,
 labels:()=>setLabels(!data.labels),history:historyPanel,map:mapPanel,scenery,clean:()=>scenery(true),help,close,
 sound:()=>{data.sound=!data.sound;save();draw();if(data.sound)tickTone();toast(data.sound?'音效已开启':'音效已关闭')},
 add:()=>edit(data.sites.length),export:backup,clearDone:()=>{data.todos=data.todos.filter(t=>!t.done);save();todos()},
 clearRecent:()=>{data.recent=[];save();historyPanel()},
 copy:async()=>{try{await navigator.clipboard.writeText(data.note);toast('已复制便签')}catch{by('note').select();toast('内容已选中，按 Ctrl + C 复制')}},
 next:()=>{currentMonth=new Date(currentMonth.getFullYear(),currentMonth.getMonth()+1,1);calendar()},
 prev:()=>{currentMonth=new Date(currentMonth.getFullYear(),currentMonth.getMonth()-1,1);calendar()},
 today:()=>{currentMonth=new Date();calendar()},
 resetTime:()=>{data.timer.left=data.timer.duration;data.timer.end=0;save();focusTimer()},
 local:()=>{pickSerial++;map.offline();scene.locating(false);close()},
 locate,resetMap:()=>{pickSerial++;map.reset();close()},
 googleMap:()=>{
  const {lat,lon,zoom}=map.current();
  openURL('https://www.google.com/maps/@?api=1&map_action=map&center='+lat.toFixed(5)+'%2C'+lon.toFixed(5)+'&zoom='+Math.round(zoom));
 }
};
document.addEventListener('click',e=>{
 const button=e.target.closest('button,a');if(!button)return;
 const d=button.dataset;if(!['sound','scenery','clean'].includes(d.go)&&button.id!=='restore')tickTone();
 if(d.go&&Object.hasOwn(commands,d.go))return commands[d.go]();
 if(d.edit!==undefined)return edit(+d.edit);
 if(d.engine){chooseEngine(d.engine);toggleEngine(false);query.focus()}
 if(d.recent!==undefined){
  const input=data.layout==='terminal'?mapSearch.querySelector('input'):query;
  input.value=data.recent[+d.recent]||'';close();focusSearch();
 }
 if(d.shift){
  const n=+d.shift,down=d.down!==undefined,order=siteOrder(data.layout,data.sites.length);
  const to=order[order.indexOf(n)+(down?1:-1)];
  if(!data.sites[to]||(data.layout==='terminal'&&to===4))return;
  [data.sites[to],data.sites[n]]=[data.sites[n],data.sites[to]];
  const offset=content.scrollTop;
  save();shortcuts();sites();content.scrollTop=offset;
  $('[data-shift="'+to+'"]'+(down?'[data-down]':':not([data-down])'))?.focus();
 }
 if(d.glyph){selection=d.glyph;$$('[data-glyph]').forEach(el=>el.setAttribute('aria-pressed',String(el===button)))}
 if(d.length){data.timer={duration:d.length*60,end:0,left:d.length*60};save();focusTimer()}
});
document.addEventListener('contextmenu',e=>{
 const a=e.target.closest('[data-link]');if(!a)return;
 e.preventDefault();edit(Number(a.dataset.link));
});
document.addEventListener('keydown',e=>{
 if(panel.open||e.isComposing||e.repeat)return;
 if(e.key==='Escape'){
  if(!by('engines').hidden)return toggleEngine(false);
  if(!searchLayer.hidden){hideSearch();return}
  if(e.target.closest('.quick-search')){e.preventDefault();e.target.blur();return}
  e.preventDefault();scenery();return;
 }
 if(e.target.matches('input,textarea,select'))return;
 if(e.key==='/'||((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k')){e.preventDefault();focusSearch()}
 if(e.key==='?'&&!document.body.classList.contains('scenic'))help();
});
window.addEventListener('storage',e=>{
 if(e.key===key&&e.newValue){
  try{
   const next=validate(JSON.parse(e.newValue));
   if(view==='notes'&&document.activeElement===by('note'))next.note=by('note').value;
   const previous=data;
   data=next;draw();
   const changed=(...keys)=>keys.some(k=>JSON.stringify(previous[k])!==JSON.stringify(data[k]));
   if(view==='reading')by('reading-list')?.refresh();
   if(view==='todos')by('tasks')?.refresh();
   if(view==='sites'&&changed('sites','tab','layout'))by('site-list')?.refresh();
   if(view==='spaces'&&changed('sites','spaces'))spaces();
   if(view==='timer'&&changed('timer'))focusTimer();
   if(view==='history'&&changed('recent'))historyPanel();
  }catch{}
 }
});
setInterval(()=>{if(!document.hidden)renderTime(false)},1000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)renderTime()});
draw();
if(data.autoLocate)locate(true);
// Start the clock after applying the theme and starting any location request.
scene.show(document.body.classList.contains('scenic'));
