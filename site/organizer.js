import {icon} from './icons.js';
import {webURL} from './model.js';

// Open only the selected saved links. A regular preview has no extension APIs.
export async function launchGroup(urls,createTab,openWindow){
 const failed=[];
 for(const url of new Set(urls)){
  if(!webURL(url)||!/^https?:\/\//i.test(url)){failed.push(url);continue}
  try{
   if(createTab)await createTab({url,active:false});
   else{
    const tab=openWindow('about:blank','_blank');
    if(!tab)throw Error();
    tab.opener=null;
    tab.location.replace(url);
   }
  }catch{failed.push(url)}
 }
 return failed;
}

export function organizer({state,by,esc,show,save,toast,refreshCounts}){
 const tool=(name,action,label)=>'<button type="button" class="minor" '+action+' title="'+esc(label)+'" aria-label="'+esc(label)+'">'+icon(name)+'</button>';
 const link=(url,title,glyph)=>'<a rel="noreferrer noopener" href="'+esc(url)+'" target="'+(state().tab?'_blank':'_self')+'">'+icon(glyph)+'<div><b>'+esc(title)+'</b><small>'+esc(new URL(url).hostname)+'</small></div></a>';
 function reading(){
  show('reading','LIBRARY  //  READ LATER','稍后阅读',
   '<form id="save-article"><input id="article-url" placeholder="粘贴文章网址" aria-label="文章网址" inputmode="url" maxlength="2048" required autofocus autocomplete="off">'+
   '<div class="inline"><input id="article-title" placeholder="标题（选填）" aria-label="文章标题" maxlength="96"><button type="submit" class="btn accent">加入列表</button></div></form>'+
   '<div class="library-filter" role="group" aria-label="阅读状态"><button data-read="0"></button><button data-read="1"></button></div><div id="reading-list"></div>');
  let read=false;
  const list=by('reading-list'),filters=by('panel').querySelector('.library-filter');
  function render(){
   const items=state().reading,unread=items.filter(item=>!item.read).length;
   for(const button of filters.children){
    const done=button.dataset.read==='1';
    button.setAttribute('aria-pressed',String(done===read));
    button.textContent=done?'已读  '+(items.length-unread):'未读  '+unread;
   }
   list.innerHTML=items.map((item,i)=>item.read!==read?'':'<div class="webrow" data-index="'+i+'">'+link(item.url,item.title,'reading')+
    tool(read?'history':'check','data-mark',read?'标为未读':'标为已读')+tool('clear','data-remove','移出阅读列表')+'</div>').join('')||
    '<p class="empty">'+(read?'还没有标记为已读的文章。':'没有未读文章。')+'</p>';
  }
  function commit(){save();refreshCounts();if(list.isConnected)render()}
  filters.onclick=e=>{
   const filter=e.target.closest('button');if(!filter)return;
   read=filter.dataset.read==='1';render();
  };
  by('save-article').onsubmit=e=>{
   e.preventDefault();
   const items=state().reading,url=webURL(by('article-url').value.trim());
   if(!url||url.length>2048)return toast('请输入有效的网页地址');
   const i=items.findIndex(item=>item.url===url);
   if(i<0&&items.length>=100)return toast('阅读列表已满，请先移出一些文章');
   const title=by('article-title').value.trim()||items[i]?.title||new URL(url).hostname;
   if(i>=0)items.splice(i,1);
   items.unshift({url,title,read:false});
   read=false;e.target.reset();commit();by('article-url').focus();
  };
  list.onclick=e=>{
   const button=e.target.closest('button');if(!button)return;
   const items=state().reading,i=Number(button.closest('[data-index]').dataset.index);
   if(button.hasAttribute('data-mark'))items[i].read=!read;
   else{
    const [removed]=items.splice(i,1);
    toast('已移出阅读列表',()=>{
     const current=state().reading;
     if(current.length>=100||current.some(item=>item.url===removed.url))return;
     current.splice(i,0,removed);read=removed.read;commit();
    });
   }
   commit();
  };
  render();
  list.refresh=render;
 }
 function spaces(){
  const data=state(),sites=new Map(data.sites.map(s=>[s[1],s]));
  show('spaces','LAUNCH  //  WORKSPACES','工作区',
   '<div class="organizer-lead"><span>选择一组网站，在新标签页中一起打开。</span><button class="btn accent" id="new-space">＋ 新建</button></div>'+
   '<div id="space-list">'+(data.spaces.map(({name,urls},i)=>
    '<section class="space-card" data-space="'+i+'"><header><small>'+String(i+1).padStart(2,'0')+'</small><b>'+esc(name)+'</b>'+
    tool('edit','data-change','编辑工作区 '+name)+'<button class="btn launch" data-launch>打开 '+urls.length+' 个</button></header>'+
    '<div class="space-links">'+urls.map(url=>{
     const [label,,glyph]=sites.get(url);
     return '<a href="'+esc(url)+'" title="'+esc(label)+'" target="_blank" rel="noopener noreferrer">'+icon(glyph)+'<span>'+esc(label)+'</span></a>';
    }).join('')+'</div></section>').join('')||'<p class="empty">新建工作区，从收藏中挑选一组网站。</p>')+'</div>');
  by('new-space').onclick=()=>editSpace();
  by('space-list').onclick=async e=>{
   const button=e.target.closest('button');if(!button)return;
   const card=button.closest('[data-space]'),i=Number(card.dataset.space);
   if(button.hasAttribute('data-change'))return editSpace(i);
   const urls=state().spaces[i].urls;
   button.disabled=true;
   const api=location.protocol==='chrome-extension:'&&globalThis.chrome?.tabs;
   const failed=await launchGroup(urls,api?.create?options=>api.create(options):null,window.open.bind(window));
   if(!card.isConnected)return;
   button.disabled=false;
   card.querySelectorAll('a').forEach(a=>a.classList.toggle('blocked',failed.includes(a.href)));
   toast(failed.length?'有 '+failed.length+' 个链接未打开，可单独点击高亮项':'已打开 '+urls.length+' 个网站');
  };
 }
 function editSpace(i){
  const original=state(),current=original.spaces[i];
  const changed=()=>state()!==original&&['spaces','sites'].some(k=>JSON.stringify(original[k])!==JSON.stringify(state()[k]));
  if(!current&&original.spaces.length>=16)return toast('最多创建 16 个工作区');
  const selected=new Set(current?.urls),sites=new Map(original.sites.map(s=>[s[1],s]));
  const urls=[...sites.keys()];
  show('edit-space','LAUNCH  //  COLLECTION',current?'编辑工作区':'新建工作区',
   '<form id="space-form"><label class="field">名称<input id="space-name" value="'+esc(current?.name||'')+'" placeholder="例如，查资料" maxlength="24" required autofocus></label>'+
   '<div class="organizer-lead">从收藏中选择网站 <span id="picked"></span></div>'+
   '<div class="space-grid">'+urls.map((url,k)=>{
    const [title,,glyph]=sites.get(url);
    return '<label title="'+esc(url)+'"><input type="checkbox" value="'+k+'" '+(selected.has(url)?'checked':'')+'>'+icon(glyph)+'<span>'+esc(title)+'</span></label>';
   }).join('')+'</div><div class="actions sticky">'+(current?'<button type="button" class="btn" id="delete-space">删除分组</button>':'')+
   '<button class="btn" type="button" data-go="spaces">取消</button><button class="btn accent" type="submit">保存</button></div></form>');
  const form=by('space-form');
  const count=()=>{by('picked').textContent=selected.size+' / 10'};
  count();
  form.onchange=e=>{
   const box=e.target;if(box.type!=='checkbox')return;
   if(box.checked&&selected.size>=10){box.checked=false;return toast('每组最多选择 10 个网站')}
   if(box.checked)selected.add(urls[box.value]);else selected.delete(urls[box.value]);
   count();
  };
  if(current)by('delete-space').onclick=()=>{
   if(changed()){spaces();return toast('收藏或工作区已在其他标签页更新，请重新选择')}
   const data=state();
   data.spaces.splice(i,1);save();spaces();
   toast('已移除分组，网站仍在收藏中',()=>{
    if(data!==state()||data.spaces.length>=16)return;
    data.spaces.splice(i,0,current);save();
    if(by('space-list'))spaces();
   });
  };
  form.onsubmit=e=>{
   e.preventDefault();
   if(changed()){spaces();return toast('收藏或工作区已在其他标签页更新，请重新选择')}
   const data=state();
   const name=by('space-name').value.trim();
   if(!name||!selected.size)return toast('请填写名称并选择至少一个网站');
   const space={name,urls:[...selected]};
   if(current)data.spaces[i]=space;else data.spaces.push(space);
   if(save())spaces();
  };
 }
 return {reading,spaces};
}
