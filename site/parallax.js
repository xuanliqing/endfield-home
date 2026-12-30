// The map and its shell are siblings so that the console can overlap the map.
// Both use the same camera and transform origin, including at tablet breakpoints.
const clamp=value=>Math.max(-1,Math.min(1,value));
export function aim(x,y,width,height){
 return [clamp(2*x/Math.max(1,width)-1),clamp(2*y/Math.max(1,height)-1)];
}
export function approach(from,to,dt,lag){
 const value=to+(from-to)*Math.exp(-dt/lag);
 return Math.abs(value-to)<.001?to:value;
}
export function terminalParallax(tilt){
 const body=document.body,dialog=document.getElementById('panel');
 const allowed=matchMedia('(min-width:640px) and (prefers-reduced-motion:no-preference)');
 const wide=matchMedia('(min-width:761px) and (min-aspect-ratio:6/5)');
 const find=selector=>document.querySelector(selector);
 const stage=find('#console'),map=find('.instrument'),beam=find('.beam'),vista=find('.vista');
 const get=selector=>Array.from(document.querySelectorAll(selector));
 // Offsets relative to the case. The recessed map lags behind the glass,
 // raised keys and badges travel further. Never separate a pin from its tile.
 const near=[
  ['.operator-card,.power',-.84,-.44],['.bulletin,.quit',-.58,-.3],
  ['.wallet,.dock,.day-pill',-.53,-.34,true],['.trademark',-.34,.22,true],
  ['.system-tools,.charge,.explore,#console .quick-search',-.6,-.3],
  ['.port,.bank,.bank-step',-.24,-.23],['.map-core',.46,.3],
  ['#district,#pointer',-.26,-.17],['.district-labels',-.35,-.23],['.map-title',.06,.03,true],
  ['.map-keys',-.25,-.19,true],['.horizon',.86,.56]
 ].map(([sel,dx,dy,center])=>[get(sel),dx,dy,center]);
 const ringBars=get('.topbar,.bottom');
 let x=0,y=0,tx=0,ty=0,bx=0,by=0,frame=0,previous=0,held=null;
 let ring=body.dataset.layout==='ring',enabled=false;
 let width=innerWidth,height=innerHeight;
 function paint(foreground=true,background=true){
  if(background)vista.style.translate=bx||by?(-.3*bx)+'rem '+(-.17*by)+'rem':'';
  if(!foreground)return;
  const rest=x===0&&y===0;
  const shift=(node,dx,dy,center=false)=>{
   const title=node.classList.contains('map-title');
   node.style.translate=rest?'':(center?'calc(-50% + '+dx+'rem)':dx+'rem')+' '+(title?'calc(-50% + '+dy+'rem)':dy+'rem');
  };
  // The rear environment trails the dial. The map pointer stays pinned to
  // geographic coordinates while the top of the light column swings freely.
  const camera=rest?'':'translate(-50%,-50%) translate3d('+((ring?-1.86:-1.12)*x)+'rem,'+(-.83*y)+'rem,0) '+
   'perspective(154rem) rotateX('+(3.6*y)+'deg) rotateY('+(-3.35*x)+'deg) rotateZ('+(-.68*x)+'deg)';
  map.style.transform=camera;
  if(ring){
   for(const bar of ringBars)shift(bar,-1.22*x,-.52*y);
  }else{
   stage.style.transform=camera;
   for(const [nodes,dx,dy,center] of near){
    for(const node of nodes)shift(node,x*dx,y*dy,center);
   }
   beam.style.rotate=rest?'':(-5.8*x)+'deg';
   beam.style.scale=rest?'':'1 '+(1-.12*y);
   tilt(x,y);
  }
 }
 function stop(){
  cancelAnimationFrame(frame);frame=previous=0;
 }
 function reset(){
  stop();held=null;
  x=y=tx=ty=bx=by=0;
  paint();
 }
 function tick(now){
  const dt=previous?Math.max(1,Math.min(64,now-previous)):12;
  previous=now;
  const lag=tx===0&&ty===0?76:51;
  const foreground=x!==tx||y!==ty,background=bx!==tx||by!==ty;
  x=approach(x,tx,dt,lag);y=approach(y,ty,dt,lag);
  bx=approach(bx,tx,dt,70);by=approach(by,ty,dt,70);
  paint(foreground,background);
  if(x!==tx||y!==ty||bx!==tx||by!==ty)frame=requestAnimationFrame(tick);
  else frame=previous=0;
 }
 function moveTo(u,v){
  tx=u;ty=v;
  if(!frame&&(x!==tx||y!==ty||bx!==tx||by!==ty))frame=requestAnimationFrame(tick);
 }
 function center(){
  held=null;moveTo(0,0);
 }
 function sync(){
  const next=body.dataset.layout==='ring';
  const possible=allowed.matches&&(!next||wide.matches)&&!body.classList.contains('still')&&!document.hidden;
  if(next!==ring||!possible){
   reset();
   ring=next;
  }
  enabled=possible&&!dialog.open&&!body.matches('.scenic,.searching');
  if(!enabled)center();
 }
 function move(event){
  if(!enabled||event.pointerType!=='mouse'||held!==null||event.buttons)return;
  moveTo(...aim(event.clientX,event.clientY,width,height));
 }
 const changes=new MutationObserver(sync);
 changes.observe(body,{attributes:true,attributeFilter:['class','data-layout']});
 changes.observe(dialog,{attributes:true,attributeFilter:['open']});
 allowed.addEventListener('change',sync);
 wide.addEventListener('change',sync);
 document.addEventListener('visibilitychange',sync);
 window.addEventListener('resize',()=>{width=innerWidth;height=innerHeight;center()});
 window.addEventListener('blur',center);
 document.documentElement.addEventListener('pointerleave',()=>{if(held===null)center()});
 window.addEventListener('pointermove',move,{passive:true});
 // Freeze the projection during a drag, then ease from the frozen view to the
 // release point. Any modal opened by the click takes priority in sync().
 window.addEventListener('pointerdown',event=>{
  if(event.pointerType!=='mouse'){reset();return}
  if(!enabled)return;
  held=event.pointerId;stop();
 },true);
 window.addEventListener('pointerup',event=>{
  if(event.pointerId!==held)return;
  held=null;
  if(event.clientX<0||event.clientY<0||event.clientX>=width||event.clientY>=height)center();
  else move(event);
 },true);
 window.addEventListener('pointercancel',center);
 window.addEventListener('keydown',event=>{if(event.key==='Tab')center()});
 sync();
}
