import {landscape} from './scenery.js';
export const scenes=[
 ['wuling','武陵 · 山水之间','wuling-qhd'],['outpost','前哨站 · 工人食堂','outpost'],
 ['industry','塔卫二 · 集成工业','industry-4k'],['orbit','塔卫二 · 近地轨道','orbit']
];
// Monoline figures with the same width and aligned flat terminals. Only
// changed paths are written, so the clock never shifts as the minute turns.
const figures=[
 'M26 7H38Q57 7 57 26V74Q57 93 38 93H26Q7 93 7 74V26Q7 7 26 7Z',
 'M9 23L35 7H40V100',
 'M7 28V25Q7 7 25 7H39Q57 7 57 25V30Q57 40 47 47L15 69Q7 75 7 86V93H64',
 'M7 26Q7 7 26 7H39Q57 7 57 25V31Q57 49 38 49H24M38 49Q57 49 57 67V74Q57 93 38 93H26Q7 93 7 74',
 'M47 100V7H39L7 61V69H64',
 'M62 7H10L8 45H38Q57 45 57 64V74Q57 93 38 93H26Q7 93 7 75',
 'M56 24Q56 7 38 7H27Q7 7 7 28V74Q7 93 26 93H38Q57 93 57 74V64Q57 45 38 45H26Q7 45 7 64',
 'M0 7H57V13L21 97V100',
 'M26 7H38Q57 7 57 25V31Q57 49 38 49H26Q7 49 7 31V25Q7 7 26 7ZM26 49H38Q57 49 57 67V75Q57 93 38 93H26Q7 93 7 75V67Q7 49 26 49Z',
 'M8 76Q8 93 26 93H37Q57 93 57 72V26Q57 7 38 7H26Q7 7 7 26V36Q7 55 26 55H38Q57 55 57 36'
];
const pad=n=>String(n).padStart(2,'0');
const by=id=>document.getElementById(id);
const cloud='<path d="M14 33a9 9 0 0 1-1-18 12 12 0 0 1 23 3 7.7 7.7 0 1 1 0 15Z"/>';
const art={
 sun:'<circle cx="24" cy="24" r="10"/><path d="M24 2v6m0 32v6M2 24h6m32 0h6M8 8l5 5m22 22 5 5M8 40l5-5m22-22 5-5"/>',
 moon:'<path d="M38 31A18 18 0 0 1 18 6a18 18 0 1 0 20 25Z"/><path d="M34 6v12m-6-6h12"/>',
 cloud, rain:cloud+'<path d="M15 38l-3 6m13-6-3 6m13-6-3 6"/>',
 snow:'<path d="M24 2v44M5 13l38 22M5 35l38-22M18 7l6 5 6-5M18 41l6-5 6 5M6 21l8-3-1-8m22 28-1-8 8-3M6 27l8 3-1 8m22-28-1 8 8 3"/>',
 fog:'<path d="M5 18h38M2 25h38M8 32h38M4 39h32M12 11h24"/>',
 storm:cloud+'<path fill="var(--accent)" stroke="none" d="M23 23h11l-8 10h7L17 47l4-11h-6Z"/>',
 retry:'<path d="M42 22A18 18 0 1 0 41 31M42 9v13H29"/>',
 loading:'<circle cx="24" cy="24" r="18" stroke-dasharray="5 6.31"/>'
};
function symbol(name){
 return '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">'+art[name]+'</svg>';
}
const conditions={
 0:'晴',1:'大部晴朗',2:'多云',3:'阴',45:'雾',48:'雾凇',51:'毛毛雨',53:'毛毛雨',55:'毛毛雨',
 56:'冻毛雨',57:'冻毛雨',61:'小雨',63:'中雨',65:'大雨',66:'冻雨',67:'冻雨',
 71:'小雪',73:'中雪',75:'大雪',77:'雪粒',80:'阵雨',81:'阵雨',82:'强阵雨',85:'阵雪',86:'强阵雪',
 95:'雷雨',96:'雷雨伴冰雹',99:'雷雨伴冰雹'
};
export function weatherRegion(point){
 return {lat:point.lat.toFixed(1),lon:point.lon.toFixed(1),name:point.name};
}
export async function conditionsAt(region,signal){
 const query=new URLSearchParams({latitude:region.lat,longitude:region.lon,current:'temperature_2m,weather_code,is_day'});
 const response=await fetch('https://api.open-meteo.com/v1/forecast?'+query,{signal,referrerPolicy:'no-referrer',credentials:'omit',cache:'no-store'});
 if(!response.ok)throw Error('Weather unavailable');
 const {current}=await response.json();
 const code=current?.weather_code,temp=current?.temperature_2m;
 if(!Number.isFinite(temp)||!Number.isInteger(code)||!Object.hasOwn(conditions,code))throw Error('Invalid weather');
 const icon=code<=1?(current.is_day===0?'moon':'sun'):code<=3?'cloud':code<=48?'fog':
  code>=95?'storm':code>=71&&code<=77||code===85||code===86?'snow':'rain';
 return {temp:Math.round(temp)+'°',label:conditions[code],icon};
}

export function wallpaper(){
 const root=by('wallpaper'),clock=by('wall-clock'),paths=clock.querySelectorAll('svg > path');
 const photo=root.querySelector('.wall-photo'),eye=by('wall-eye'),weather=by('weather-now');
 const demo={lat:'31.2',lon:'121.5',name:'上海 · 外滩'};
 let region=demo,controller=null,nextRefresh=0,visible=false,waiting=false;
 let index=-1,shade='',lastMinute='',lastFace='',lastSecond=-1;
 let backdrop,sequence=0;
 function paint(label,icon,temp=''){
  by('weather-art').innerHTML=symbol(icon);
  by('weather-text').textContent=label;
  by('weather-temp').textContent=temp;
  by('weather-place').textContent=region.name;
  weather.title=icon==='retry'?'天气暂不可用，点击重试':'刷新天气';
 }
 async function refresh(force=false){
  if(!visible||document.hidden||waiting||controller||(!force&&Date.now()<nextRefresh))return;
  if(force)nextRefresh=0;
  const task=controller=new AbortController();
  weather.setAttribute('aria-busy','true');
  if(!nextRefresh||force)paint('正在查询','loading');
  try{
   const result=await conditionsAt(region,AbortSignal.any([task.signal,AbortSignal.timeout(8500)]));
   if(controller!==task)return;
   paint(result.label,result.icon,result.temp);
   nextRefresh=Date.now()+15*60000;
  }catch{
   if(controller!==task)return;
   paint('天气暂不可用','retry');
   nextRefresh=Date.now()+60000;
  }finally{
   if(controller===task){controller=null;weather.removeAttribute('aria-busy')}
  }
 }
 function cancel(){
  controller?.abort();controller=null;weather.removeAttribute('aria-busy');
 }
 function place(point){
  const next=point?weatherRegion(point):demo;
  if(region.lat===next.lat&&region.lon===next.lon&&region.name===next.name)return;
  cancel();region=next;nextRefresh=0;waiting=false;
  refresh();
 }
 function locating(value){
  waiting=value;
  if(!waiting)refresh();
 }
 async function select(n){
  index=(n+scenes.length)%scenes.length;
  const request=++sequence;
  const [id,name,file]=scenes[index];
  const img=new Image();
  img.alt='';img.decoding='async';img.src='assets/official/'+file+'.jpg';
  try{await img.decode()}
  catch{
   if(request!==sequence)return;
   img.src='assets/official/'+id+'.jpg';
   try{await img.decode()}catch{return}
  }
  if(request!==sequence)return;
  const old=backdrop;
  old?.dispose();
  backdrop=landscape(id,img);
  const {node}=backdrop;
  photo.append(node);
  document.body.style.setProperty('--menu-art','url("'+img.src+'")');
  root.dataset.scene=id;
  const meter=root.querySelector('.scene-meter');
  meter.setAttribute('aria-label',name+'，第 '+(index+1)+' 张，共 '+scenes.length+' 张');
  meter.querySelectorAll('i').forEach((mark,i)=>mark.classList.toggle('selected',i===index));
  backdrop.show(visible);
  // Freeze the previous view while the next one fades over it.
  if(old)Promise.allSettled(node.getAnimations().map(a=>a.finished)).then(()=>old.node.remove());
 }
 function tick(now){
  if(!visible||document.hidden)return;
  const currentShade=document.body.dataset.shade;
  if(currentShade!==shade||index===-1){shade=currentShade;select(shade==='night'?3:0)}
  const minute=Math.floor(now.getTime()/60000);
  if(minute!==lastMinute){
   const h=pad(now.getHours()),m=pad(now.getMinutes()),face=h+m;
   paths.forEach((path,i)=>{if(face[i]!==lastFace[i])path.setAttribute('d',figures[face[i]])});
   lastFace=face;lastMinute=minute;
   clock.setAttribute('aria-label',h+':'+m);clock.dateTime=h+':'+m;
   const offset=-now.getTimezoneOffset();
   by('wall-zone').textContent='UTC'+(offset<0?'−':'+')+pad(Math.floor(Math.abs(offset)/60))+':'+pad(Math.abs(offset)%60);
   const date=[now.getFullYear(),pad(1+now.getMonth()),pad(now.getDate())];
   by('wall-date').dateTime=date.join('-');
   by('wall-date').textContent=date.join(' . ');
   by('wall-week').textContent='星期'+'日一二三四五六'[now.getDay()];
  }
  const second=now.getSeconds();
  if(lastSecond!==second){
   by('wall-second').textContent=pad(second);
   by('second-progress').style.transform='scaleX('+((second+1)/60)+')';
   lastSecond=second;
  }
  refresh();
 }
 function clean(value){
  root.classList.toggle('clean',value);
  eye.title=value?'显示信息':'隐藏信息';
  eye.setAttribute('aria-label',eye.title);eye.setAttribute('aria-pressed',String(value));
 }
 function show(on){
  visible=on;root.inert=!on;
  backdrop?.show(on);
  if(on){
   clean(false);
   if(waiting){paint('正在定位','loading');by('weather-place').textContent='等待位置'}
   tick(new Date());
  }
  else cancel();
 }
 by('wall-prev').onclick=()=>select(index-1);
 by('wall-next').onclick=()=>select(index+1);
 eye.onclick=()=>clean(!root.classList.contains('clean'));
 weather.onclick=()=>refresh(true);
 document.addEventListener('keydown',e=>{
  if(!visible||e.altKey||e.ctrlKey||e.metaKey||e.repeat||e.isComposing||e.target.closest('.quick-search'))return;
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
   e.preventDefault();select(index+(e.key==='ArrowLeft'?-1:1));
  }
 });
 window.addEventListener('online',()=>{if(visible)refresh(true)});
 return {place,tick,show,locating,clean};
}
