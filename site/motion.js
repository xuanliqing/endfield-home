import {terminalParallax} from './parallax.js';

// A single clock keeps a partially opened terminal reversible, even during staggered key reveals.
const out='cubic-bezier(.16,.74,.18,1)';
const inOut='cubic-bezier(.46,.03,.34,1)';
const steep='cubic-bezier(.24,.02,.68,.38)';
const all=selector=>document.querySelectorAll(selector);
export function terminalMotion(){
 const body=document.body,screen=document.getElementById('screen'),restore=document.getElementById('restore');
 terminalParallax();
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
  const total=opening?760:460;
  const start=document.timeline.currentTime;
  active=true;
  body.classList.add(opening?'deploying':'stowing');
  // Each track spans the full sequence, with holds at its endpoints for clean reversals.
  function track(el,delay,length,frames,easing=out,composite='replace'){
   const steps=frames.map((frame,n)=>{
    const part=frame.offset??n/(frames.length-1);
    return {easing,...frame,offset:(delay+part*length)/total};
   });
   if(composite==='add'){
    const shadow=steps.map(({opacity,...other})=>other);
    const shift=el.animate([{...shadow[0],offset:0},...shadow,{...shadow.at(-1),offset:1}],{duration:total,fill:'both',composite:'add'});
    if(start!=null)shift.startTime=start;
    tracks.push(shift);
    for(const frame of steps)delete frame.transform;
   }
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
  if(opening){
   play('.shell:not(.flight)',90,330,[
    {opacity:0,transform:'translateY(-5rem) perspective(82rem) rotateX(66deg) scale(.12)'},
    {offset:.25,opacity:.94,transform:'translateY(-4.8rem) perspective(82rem) rotateX(61deg) scale(.23)'},
    {offset:.62,opacity:.92,transform:'translateY(-1rem) perspective(82rem) rotateX(22deg) scale(.95)',easing:out},
    {opacity:1,transform:'translateY(0) perspective(82rem) rotateX(0deg) scale(1)'}],inOut);
   play('.arc-pair',272,253,[{opacity:0,strokeDashoffset:'202px'},{opacity:.93,strokeDashoffset:'0px'}]);
   play('.couplers',198,162,[off,{opacity:1}]);
   play('.sight',42,419,[off,{opacity:1,offset:.23},{opacity:.99,offset:.68},off],inOut);
   play('.sight .upper',52,330,[
    {transform:'translateY(-54px) scale(.16,.07) rotate(26deg)'},
    {transform:'translateY(-51px) scale(.62,.32) rotate(4deg)',offset:.45},
    {transform:'translateY(0px) scale(1.06) rotate(-24deg)'}],inOut);
   play('.sight .lower',40,352,[
    {transform:'translateY(82px) scale(.53,.22) rotate(-75deg)'},
    {transform:'translateY(76px) scale(.93,.59) rotate(11deg)',offset:.45},
    {transform:'translateY(0px) scale(1.36) rotate(67deg)'}],inOut);
   play('.sight .lower',215,123,[on,off]);
   play('.sight .pointers',196,93,[off,on]);
   play('#assembly',282,198,[
    {opacity:0,transform:'perspective(90rem) rotateX(22deg) scale(.81)',clipPath:'circle(9% at 50% 50%)'},
    {opacity:.77,transform:'perspective(90rem) rotateX(4deg) scale(.995)',clipPath:'circle(45% at 50% 50%)',offset:.55},
    {opacity:1,transform:'none',clipPath:'circle(74% at 50% 50%)'}],inOut);
   play('.range-ring',229,350,[{opacity:0,rotate:'54deg'},{opacity:1,rotate:'0deg'}]);
   play('.beam,.map-title',347,199,[{opacity:0,scale:'.78'},{opacity:1,scale:'1'}]);
   play('.dock',244,295,[{opacity:0,transform:'translateY(-2rem) scale(.68,.5)'},{opacity:1,transform:'none'}]);
  }else{
   play('#assembly',52,185,[{opacity:1,transform:'none'},{opacity:.7,transform:'perspective(86rem) rotateX(11deg) scale(.97)',offset:.46},{opacity:0,transform:'perspective(86rem) rotateX(38deg) scale(.69)'}],steep);
   play('.shell:not(.flight)',106,265,[
    {opacity:1,transform:'perspective(85rem) rotateX(0deg) scale(1)',filter:'blur(0px)'},
    {opacity:.85,transform:'perspective(85rem) rotateX(48deg) scale(.78)',filter:'blur(.21rem)',offset:.62},
    {opacity:0,transform:'perspective(85rem) rotateX(69deg) scale(.32)',filter:'blur(.6rem)'}],inOut);
   play('.couplers,.arc-pair',25,136,[on,off]);
   play('.sight',99,269,[off,{opacity:.96,offset:.37},{opacity:.93,offset:.68},off],inOut);
   play('.sight .upper',94,285,[{transform:'scale(1) rotate(-21deg)'},{transform:'scale(.68,.53) rotate(4deg)',offset:.68},{transform:'scale(.33,.18) rotate(45deg)'}],inOut);
   play('.sight .lower',115,88,[on,off]);
   play('.sight .lower',120,215,[{transform:'scale(.9)'},{transform:'scale(.25,.09)'}],inOut);
   play('.range-ring',38,163,[{rotate:'0deg',opacity:1},{rotate:'46deg',opacity:0}]);
   play('.dock',22,167,[{opacity:1,transform:'none'},{opacity:0,transform:'translateY(3rem) scale(.8,.38)'}],steep);
  }
  const mobile=matchMedia('(max-width:639px)').matches;
  for(const [side,els] of [[-1,all('.port .hardware')],[1,all('.bank .hardware')]]){
   els.forEach((key,i)=>{
    const row=side<0?i:Math.floor(i/2),delay=side<0?193+i*69:199+row*48+(i%2)*16;
    const rest={opacity:1,translate:'0rem 0rem',rotate:'y 0deg'};
    const edge={opacity:0,translate:(mobile?0:side*(opening?3.85:6.4))+'rem '+(mobile?2:(row-2)*.65)+'rem',rotate:'y '+(-side*36)+'deg'};
    if(opening)track(key,delay,211,[edge,{opacity:.73,translate:side*.36+'rem 0rem',rotate:'y '+(-side*8)+'deg',offset:.47},rest]);
    else track(key,54+(5-row)*9,153,[rest,edge],steep);
   });
  }
  for(const [selector,delay,dx,dy,exitDelay] of [
   ['.bulletin',142,1.8,-1.4,98],['.quit',187,1,-.7,45],
   ['.system-tools>*',310,-.8,-.6,0],['.charge',359,-1,-.6,0],['.wallet>*',389,.86,-.6,0],
   ['#console .quick-search',404,.6,-.6,15],
   ['.explore',335,-1.2,.4,12],['.day-pill',475,0,.9,75],
   ['.operator-card',506,-1.8,2.8,0],['.power',560,-1.2,1.8,0],['.trademark',541,0,1,0],['.credit',572,0,.6,0]
  ]){
   all(selector).forEach((el,i)=>{
    const rest={opacity:1,transform:'translate(0rem,0rem) scale(1)'};
    const edge={opacity:0,transform:'translate('+dx+'rem,'+dy+'rem) scale(.9)'};
    // Preserve the permanent skew and anchors of hardware mounted around the dial.
    track(el,opening?delay+i*27:exitDelay+i*9,opening?178:117,opening?[edge,rest]:[rest,edge],opening?out:steep,'add');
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
