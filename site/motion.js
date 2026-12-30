import {terminalParallax} from './parallax.js';

// A single clock keeps a partially opened terminal reversible, even during staggered key reveals.
const out='cubic-bezier(.16,.74,.18,1)';
const inOut='cubic-bezier(.46,.03,.34,1)';
const steep='cubic-bezier(.24,.02,.68,.38)';
const all=selector=>document.querySelectorAll(selector);
export function terminalMotion(tilt){
 const body=document.body,screen=document.getElementById('screen'),restore=document.getElementById('restore');
 terminalParallax(tilt);
 const reduced=matchMedia('(prefers-reduced-motion:reduce)');
 let first=true,tracks=[],active=false,token=0;
 function clear(){
  token++;
  for(const track of tracks)track.cancel();
  tracks=[];active=false;
  body.classList.remove('deploying','stowing');
 }
 function settle(){
  const hidden=body.classList.contains('scenic');
  clear();
  restore.hidden=!hidden;
  if(hidden&&!document.querySelector('#wallpaper.clean')&&!document.activeElement.closest('#wallpaper'))restore.focus({preventScroll:true});
 }
 function run(opening){
  const terminal=body.dataset.layout==='terminal';
  if(!terminal||reduced.matches||body.classList.contains('still')||document.hidden){settle();return}
  if(active){
   for(const track of tracks)track.reverse();
   finish();
   return;
  }
  const total=opening?670:300;
  const start=document.timeline.currentTime;
  active=true;
  body.classList.add(opening?'deploying':'stowing');
  // Each track spans the full sequence, with holds at its endpoints for clean reversals.
  function track(el,delay,length,frames,easing=out){
   const steps=frames.map((frame,n)=>{
    const part=frame.offset??n/(frames.length-1);
    return {easing,...frame,offset:(delay+part*length)/total};
   });
   const animation=el.animate([{...steps[0],offset:0},...steps,{...steps.at(-1),offset:1}],{duration:total,fill:'both'});
   if(start!=null)animation.startTime=start;
   tracks.push(animation);
  }
  const play=(selector,...args)=>all(selector).forEach(el=>track(el,...args));
  function finish(){
   const runId=++token;
   Promise.all(tracks.map(a=>a.finished)).then(()=>{if(token===runId)settle()},()=>{});
  }
  const off={opacity:0},on={opacity:1};
  // The projection first opens as a thin amber plane. The case approaches
  // from above it, while the blue compass rises from underneath.
  if(opening){
   play('.sight',34,382,[off,{opacity:1,offset:.12},{opacity:.98,offset:.75},off],'linear');
   play('.sight .plane',34,264,[
    {transform:'scale(.12,.048) rotate(13deg)'},
    {offset:.48,transform:'scale(.91,.51) rotate(4deg)'},
    {offset:.7,transform:'scale(.984,.74) rotate(-2deg)'},
    {transform:'scale(1) rotate(-5deg)'}],'linear');
   play('.sight .upper',115,189,[
    {opacity:0,transform:'translateY(-56px) scale(.03,.01)'},
    {opacity:1,offset:.24,transform:'translateY(-53px) scale(.28,.1)'},
    {opacity:1,offset:.6,transform:'translateY(-35px) scale(.82,.54)'},
    {opacity:1,transform:'translateY(0px) scale(1)'}],'linear');
   play('.sight .lower',92,281,[
    {opacity:0,transform:'translateY(51px) scale(.08,.03) rotate(-40deg)'},
    {opacity:.8,offset:.28,transform:'translateY(57px) scale(.96,.59) rotate(-10deg)'},
    {opacity:.22,transform:'translateY(25px) scale(1.13,1.1) rotate(2deg)'}],inOut);
   play('.sight .pointers',124,60,[off,on]);
   play('.shell:not(.flight)',240,108,[off,on]);
   play('.casing',235,116,[{transform:'translateY(-28px) scale(.86,.64)'},{transform:'translateY(0) scale(1)'}]);
   play('.arc-pair',265,190,[{opacity:0,strokeDashoffset:'98px'},{opacity:.93,strokeDashoffset:'0px'}]);
   play('.couplers',250,87,[off,on]);
   play('#assembly',315,115,[
    {opacity:0,scale:'.98 .91'},{offset:.37,opacity:.18,scale:'1 .99'},
    {offset:.59,opacity:.08,scale:'1'},{opacity:1,scale:'1'}],'linear');
   play('.range-ring',310,164,[{opacity:0,rotate:'35deg'},{opacity:.55,rotate:'0deg'}]);
   play('#district',360,134,[{opacity:0,translate:'0 .79rem'},{opacity:1,translate:'0 0'}]);
   play('.beam',397,134,[{opacity:0,scale:'1 .07'},{opacity:1,scale:'1'}]);
   play('.map-title,.arrowhead',412,81,[off,on]);
  }else{
   play('.beam,.map-title,.arrowhead',0,60,[on,off]);
   play('#district',32,85,[{opacity:1,translate:'0 0'},{opacity:0,translate:'0 .79rem'}]);
   play('#assembly',64,99,[{opacity:1,scale:'1'},{opacity:0,scale:'.96 .82'}],steep);
   play('.shell:not(.flight)',137,106,[on,off],steep);
   play('.casing',121,130,[{transform:'scale(1)'},{transform:'translateY(-18px) scale(.22,.09)'}],inOut);
   play('.couplers,.horizon,.arc-pair',24,91,[on,off]);
   play('.sight',114,160,[off,{opacity:1,offset:.25},{opacity:.93,offset:.65},off],'linear');
   play('.sight .plane',129,146,[{transform:'scale(1)'},{transform:'scale(.12,.05) rotate(19deg)'}],inOut);
   play('.sight .upper',115,147,[{transform:'scale(1)'},{transform:'translateY(-32px) scale(.16,.05)'}],inOut);
   play('.sight .lower',112,145,[{transform:'translateY(42px) scale(1.08,.92)'},{transform:'translateY(29px) scale(.24,.09)'}],inOut);
  }
  for(const key of all('.port .hardware,.bank .hardware')){
   if(key.hidden)continue;
   const slot=key.dataset.row;
   const row=slot==null?Array.from(key.parentElement.children).indexOf(key):Math.max(0,+slot);
   const ghost={opacity:0,scale:'.95 .98'};
   const solid={opacity:1,scale:'1'};
   const delay=slot==null?302+row*37:303+row*32;
   if(opening)track(key,delay,97,[ghost,{opacity:.69,offset:.37},{opacity:.32,offset:.54},solid],'linear');
   else track(key,Math.max(0,41-row*6),81,[solid,{opacity:.31,offset:.48},{opacity:.54,offset:.68},ghost],'linear');
  }
  for(const [selector,delay,exitDelay] of [
   ['.bulletin',254,121],['.quit',278,39],['.bank-step',283,58],
   ['.system-tools>*',385,0],['.charge',409,0],['.wallet>*',397,0],
   ['#console .quick-search',448,15],['.explore',423,12],['.day-pill',543,13],
   ['.dock button',423,37],['.operator-card,.power',534,0],['.trademark,.credit',550,0]
  ]){
   all(selector).forEach((el,i)=>{
    const stagger=selector==='.dock button'?74:13;
    const edge={opacity:0,scale:'.94 .9'},rest={opacity:1,scale:'1'};
    track(el,opening?delay+i*stagger:exitDelay,opening?98:63,opening?[edge,rest]:[rest,edge],opening?out:steep);
   });
  }
  finish();
 }
 function toggle(){
  const hidden=body.classList.toggle('scenic');
  screen.inert=hidden;restore.hidden=true;
  if(!hidden)restore.blur();
  run(!hidden);
 }
 function configure(layoutChanged){
  if(layoutChanged||body.classList.contains('still'))settle();
  if((first||layoutChanged)&&!body.classList.contains('scenic'))run(true);
  first=false;
 }
 reduced.addEventListener('change',()=>{if(reduced.matches)settle()});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&active)settle()});
 return {toggle,configure};
}
