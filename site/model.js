export const engines={Google:'https://www.google.com/search?q=',Bing:'https://www.bing.com/search?q='};
export const defaults={
 layout:'terminal',avatar:'admin',username:'管理员',engine:'Bing',shade:'auto',sound:false,effects:!matchMedia('(prefers-reduced-motion: reduce)').matches,labels:true,tab:true,
 autoLocate:true,
 sites:[
  ['哔哩哔哩','https://www.bilibili.com/','tv'],['Twitter','https://x.com/','social'],
  ['ChatGPT','https://chatgpt.com/','chat'],['GitHub','https://github.com/','code'],
  ['谷歌邮箱','https://mail.google.com/','mail'],['谷歌翻译','https://translate.google.com/','translate'],
  ['YouTube','https://www.youtube.com/','video'],['知乎','https://www.zhihu.com/','chat'],
  ['云端硬盘','https://drive.google.com/','box'],['维基百科','https://zh.wikipedia.org/','book']
 ],todos:[],note:'',recent:[],reading:[],spaces:[],timer:{duration:1500,left:1500,end:0}
};
// Reference bookmarks by their normalized URL so rearranging the keypad never changes a group.
const starterSpaces=[['工作',[3,2,5,8]],['影音',[0,6]]];
function starterGroups(sites){
 const urls=new Set(sites.map(s=>s[1]));
 return starterSpaces.map(([name,slots])=>({name,urls:slots.map(i=>defaults.sites[i][1]).filter(url=>urls.has(url))})).filter(s=>s.urls.length>1);
}
defaults.spaces=starterGroups(defaults.sites);
export function syncSpaces(data,oldURL,replacement){
 const valid=new Set(data.sites.map(s=>s[1]));
 for(const space of data.spaces){
  const urls=space.urls.map(url=>url===oldURL&&!valid.has(url)?replacement:url);
  space.urls=[...new Set(urls.filter(url=>valid.has(url)))];
 }
 data.spaces=data.spaces.filter(space=>space.urls.length);
}
export function timerAction(timer){
 return timer.end?'暂停专注':timer.left>0&&timer.left<timer.duration?'继续专注':'开始专注';
}
export function switchTimer(timer,now=Date.now()){
 if(timer.end){
  timer.left=Math.max(0,Math.ceil((timer.end-now)/1000));
  timer.end=0;
 }else{
  timer.left=timer.left||timer.duration;
  timer.end=now+timer.left*1000;
 }
}
export const glyphs=['globe','book','chat','box','star','code','video','translate','mail','grid','tool','folder','pin','photo','note','compass','keyboard','timer','tv','social','archive'];
export function webURL(value){
 if(typeof value!=='string'||!value.trim()||value.length>2048||/\s/.test(value))return '';
 if(/^[a-z][\w+.-]*:/i.test(value)&&!/^https?:\/\//i.test(value)&&!/^([\w.-]+):\d+(\/|$)/.test(value))return '';
 try{
  const u=new URL(/^https?:\/\//i.test(value)?value:'https://'+value);
  if(!/^https?:$/.test(u.protocol)||u.username||u.password||!u.hostname||(!u.hostname.includes('.')&&u.hostname!=='localhost'&&!u.hostname.includes(':')))return '';
  return u.href;
 }catch{return ''}
}
export function validate(raw){
 if(!raw||!Array.isArray(raw.sites)||raw.sites.length<10||raw.sites.length>80)throw Error('备份格式不正确');
 const v=structuredClone(defaults);
 for(const key of ['effects','labels','tab','sound','autoLocate'])if(typeof raw[key]==='boolean')v[key]=raw[key];
 if(Object.hasOwn(engines,raw.engine))v.engine=raw.engine;
 if(['admin','admin-m','classic','perlica','chen','laevatain','yvonne'].includes(raw.avatar))v.avatar=raw.avatar;
 if(raw.layout==='ring')v.layout='ring';
 if(['light','night','auto'].includes(raw.shade))v.shade=raw.shade;
 if(typeof raw.username==='string')v.username=raw.username.trim().slice(0,16)||v.username;
 v.sites=raw.sites.map(s=>{
  if(!Array.isArray(s)||typeof s[0]!=='string'||!s[0].trim()||!webURL(s[1]))throw Error('备份包含无效网站');
  return [s[0].trim().slice(0,28),webURL(s[1]),glyphs.includes(s[2])?s[2]:'globe'];
 });
 if(typeof raw.note==='string')v.note=raw.note.slice(0,12000);
 if(Array.isArray(raw.todos))v.todos=raw.todos.slice(0,100).filter(t=>t&&typeof t.text==='string').map(t=>({text:t.text.slice(0,120),done:!!t.done}));
 if(Array.isArray(raw.reading)){
  const seen=new Set();
  for(const item of raw.reading.slice(0,100)){
   const url=webURL(item?.url);
   if(!url||seen.has(url)||url.length>2048)continue;
   seen.add(url);
   const title=typeof item.title==='string'?item.title.trim().slice(0,96):'';
   v.reading.push({title:title||new URL(url).hostname,url,read:item.read===true});
  }
 }
 v.spaces=Array.isArray(raw.spaces)?raw.spaces.slice(0,16)
  .filter(s=>typeof s?.name==='string'&&s.name.trim()&&Array.isArray(s.urls))
  .map(s=>({name:s.name.trim().slice(0,24),urls:s.urls.slice(0,10).map(webURL)})):starterGroups(v.sites);
 syncSpaces(v);
 if(Array.isArray(raw.recent))v.recent=raw.recent.filter(q=>typeof q==='string').slice(0,25).map(q=>q.slice(0,2000));
 const t=raw.timer;
 if(t&&[300,900,1500,2700,3600].includes(t.duration)&&Number.isInteger(t.left)&&t.left>=0&&t.left<=t.duration&&Number.isFinite(t.end)&&t.end>=0&&t.end<=Date.now()+3600000)v.timer={duration:t.duration,left:t.left,end:t.end};
 return v;
}
export function pathFor(angle,start=170,end=269){
 const point=(r,a)=>[Math.cos(a*Math.PI/180)*r,Math.sin(a*Math.PI/180)*r].map(n=>(50+n/6.6).toFixed(3)+'%').join(' ');
 const points=[];
 for(let j=-44;j<=44;j+=2)points.push(point(end,angle+j));
 for(let j=44;j>=-44;j-=2)points.push(point(start,angle+j));
 return 'polygon('+points.join(',')+')';
}
