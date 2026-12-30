import {aim,approach} from './parallax.js';

// The art direction and flow paths below use a common 16:9 coordinate system.
// Match object-fit:cover so the water stays on its bank, even in portrait.
export function cover(width,height,focus){
 const scale=Math.max(width/1600,height/900);
 return {scale,x:(width-scale*1600)*focus,y:(height-scale*900)*.5};
}

const {sin,cos,PI,pow}=Math,turn=2*PI;
const mix=(a,b,t)=>a+(b-a)*t;
const unit=x=>x-Math.floor(x);
const clamp=x=>Math.max(0,Math.min(1,x));
const fade=(x,enter=.15,leave=.2)=>clamp(Math.min(x/enter,(1-x)/leave));
function particles(count,seed){
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 return Array.from({length:count},()=>[random(),random(),random(),random(),random(),random()]);
}
function sprite(size,stops){
 const canvas=document.createElement('canvas');
 canvas.width=canvas.height=size;
 const g=canvas.getContext('2d'),r=size/2;
 const brush=g.createRadialGradient(r,r,0,r,r,r);
 for(const [u,c] of stops)brush.addColorStop(u,c);
 g.fillStyle=brush;g.fillRect(0,0,size,size);
 return canvas;
}
function brushes(ctx){
 const gold=sprite(96,[[0,'#fff'],[.07,'#fffddc'],[.135,'#fff6a9fd'],[.21,'#ffd95693'],[.46,'#ffbc2837'],[1,'#ffb30500']]);
 const blue=sprite(80,[[0,'#fff'],[.09,'#defcff'],[.28,'#93d6ff8a'],[1,'#60a3ff00']]);
 const mist=sprite(160,[[0,'#eafaffed'],[.45,'#e4f5ff85'],[1,'#d8f3fc00']]);
 const warm=sprite(96,[[0,'#fffce6'],[.55,'#ffe6ad5f'],[1,'#ffe6ad00']]);
 function light(brush,x,y,w,h,alpha){
  if(alpha<=.001)return;
  ctx.globalAlpha=Math.min(alpha,1);
  ctx.drawImage(brush,x-w,y-h,w*2,h*2);
 }
 return {light,gold,blue,mist,warm};
}

// Each channel follows its own quadratic centreline. Falling threads accelerate
// towards the foot, then turn into drifting spray on the rocks below.
const falls=[
 // source, bend, end, half-width, strength, transit time
 [1204,96,1216,161,1242,222,11,.33,1.3],
 [1229,244,1220,291,1262,451,21,.45,1.7],
 [1124,376,1122,423,1151,555,9,.87,1.25],
 [1242,483,1235,502,1255,588,10,.87,.88],
 [1216,502,1206,553,1214,614,13,.45,1.15],
 [1298,462,1317,533,1322,636,11,.75,1.44],
 [1217,596,1214,655,1210,702,14,.58,1.1],
 [1179,579,1199,619,1201,685,5,.31,1.04],
 [1000,606,965,621,947,710,19,.19,1.44],
 [1128,746,1115,755,1121,784,6,.9,.65]
];
const bezier=(a,b,c,t)=>mix(mix(a,b,t),mix(b,c,t),t);
function cascade(ctx,{light,mist}){
 const streams=falls.map((path,i)=>({path,drops:particles(16+Math.round(path[6]*1.7),803+i)}));
 return t=>{
  for(const {path,drops} of streams){
   const [x0,y0,cx,cy,x1,y1,radius,power,period]=path;
   for(const [a,b,c,d,e] of drops){
    const u=unit(t*(.81+c*.38)/period+a),v=u*(.48+.52*u);
    const width=radius*(.62+v*.53);
    const x=bezier(x0,cx,x1,v)+(b*2-1)*width+.72*sin(9*v+c*17+t*3);
    const y=bezier(y0,cy,y1,v);
    const tail=(.07+.16*d)*(y1-y0)*(.5+v);
    const slope=mix(cx-x0,x1-cx,v)/Math.max(1,mix(cy-y0,y1-cy,v));
    ctx.save();
    ctx.transform(1,0,slope,1,x,y);
    light(mist,0,0,.68+e*e*width*.34,tail,power*fade(u,.18,.22)*(.23+d*.6));
    ctx.restore();
    if(a<.34){
     const s=unit(t*(.64+d*.33)+b);
     light(mist,x1+(c-.5)*radius*(1+3*s),y1-s*(9+14*e),radius*(.3+.88*s),6+s*12,.11*power*fade(s));
    }
   }
  }
 };
}

function pond(ctx,img,{light,mist}){
 const shore=new Path2D('M0 811L160 802 421 798 577 797 669 797 668 845 714 851 720 804 786 796 941 795 1026 795 1090 792 1155 810 1100 856 1184 900H0Z M881 831L880 865 942 865 1049 858 1006 837Z');
 const fragments=particles(130,615);
 const ratio=img.naturalWidth/1600;
 return t=>{
  ctx.save();ctx.clip(shore,'evenodd');
  // Refract only the reflected light. Vary the spatial frequency with
  // distance from the bank instead of sliding the entire river sideways.
  ctx.globalAlpha=.88;
  for(let y=792;y<900;y+=1.25){
   const d=(y-790)/110;
   const phase=62*Math.log(1+d*2.6);
   const swell=sin(phase*.37-t*1.9)+.46*cos(phase*1.3+t*2.21);
   const dx=(.2+d)*(swell*4.6+2.5*sin(phase*.9-t*3.1));
   const dy=d*(sin(phase*.8+t*2.1)+swell*.59);
   ctx.drawImage(img,0,(y+dy)*ratio,1200*ratio,1.31*ratio,dx,y,1200,1.31);
  }
  for(const [a,b,c,d] of fragments){
   const y=798+101*b,x=310+a*820+sin(t*(.4+c)+d*20)*10;
   const glint=pow(Math.max(0,cos(a*49+b*35+t*(.84+d*1.3))),5);
   light(mist,x,y,2+12*b*c,.35+.85*d,glint*(.1+.54*c));
  }
  for(const [x,y] of [[688,861],[1123,791],[550,829],[834,879]]){
   const v=unit(t*.56+y*.21);
   light(mist,x,y,12+v*53,2.4,.11*fade(v));
   ring(ctx,x,y,v,1);
  }
  ctx.restore();
 };
}
function ring(ctx,x,y,u,size){
 const r=(3+Math.sqrt(u)*42)*size;
 ctx.beginPath();ctx.ellipse(x,y,r,r*.128,0,.13,6.04);
 ctx.globalAlpha=.6*fade(u,.08,.86);ctx.lineWidth=.84;ctx.strokeStyle='#d8f9ff';ctx.stroke();
}

// Anchor the petals to the blossom canopy. Wind bends a petal's path and
// rotates its face independently. Falling into the water triggers a ripple.
const blossomBranches=[[614,378,783,426],[790,350,891,309],[819,419,1020,433],[853,477,1113,542],[778,489,888,535]];
function blossoms(ctx,{light,warm}){
 const face=new Path2D('M-1 0Q-.42-1.1 .58-.67Q1-.48 .91-.09L.63 .025 .94 .21Q.58 .86 -.06 .62Q-.74 .49-1 0Z');
 const fold=new Path2D('M-1 0Q-.26-.24 .63 .025L.94 .21Q.58 .86 -.06 .62Q-.74 .49-1 0Z');
 const pink=ctx.createLinearGradient(-1,0,1,.15);
 pink.addColorStop(0,'#ffbad1');pink.addColorStop(.65,'#ffe2e1');pink.addColorStop(1,'#fffefa');
 const petals=particles(57,8216).map(([a,b,c,d,e,f],i)=>{
  const [x,y,x1,y1]=blossomBranches[i%blossomBranches.length];
  const front=i%8===0;
  const depth=front?1.5+.83*c:.24+.79*c;
  const startX=mix(x,x1,a)+(front?210*(d-.5):0);
  const startY=mix(y,y1,a)+(b-.5)*52;
  const range=(f-.36)*390*(front?2:1);
  const endX=startX+range;
  const wet=!front&&endX>385&&endX<1080&&Math.abs(endX-690)>50;
  const endY=wet?809+84*d:front?958:715+88*d;
  return {a,b,c,d,e,f,depth,startX,startY,range,endX,endY,wet};
 }).sort((a,b)=>a.depth-b.depth);
 return (t,px,py)=>{
  for(const {a,b,c,d,e,f,depth,startX,startY,range,endX,endY,wet} of petals){
   const phase=unit(e+t/(9.6+6.2*b-1.52*depth)),u=Math.min(1,phase/.88);
   const drift=sin(PI*u),angle=f*turn+u*(8+16*c);
   const x=startX+range*u+drift*((35+23*b)*sin(angle)+28*cos(angle*.41)+44*sin(u*4.2))
           -px*(depth-.36)*17*drift;
   const y=mix(startY,endY,u)+drift*(11*cos(angle*1.4)+14*sin(angle*.61)-py*depth*10);
   if(u>=1){
    if(wet)ring(ctx,endX,endY,(phase-.88)/.12,.58);
    continue;
   }
   const r=(2.45+3.85*d)*depth*(.84+.24*u);
   const pitch=cos(angle*1.21+a*19);
   const alpha=fade(u,.13,wet?.055:.16)*(.5+.45*Math.min(depth,1));
   if(depth>1.25)light(warm,x,y,r*1.85,r*1.43,alpha*.18);
   ctx.save();ctx.translate(x,y);ctx.rotate(.64*angle+.62*sin(angle));
   ctx.scale(r,r*(.12+.82*Math.abs(pitch)));
   ctx.globalAlpha=alpha;ctx.fillStyle=pink;ctx.fill(face);
   ctx.fillStyle=pitch<0?'#f2a8bd88':'#e780a14d';ctx.fill(fold);
   ctx.restore();
  }
 };
}
function wuling(ctx,img,brush){
 const {light,mist,gold,warm}=brush;
 const water=pond(ctx,img,brush),falls=cascade(ctx,brush),petals=blossoms(ctx,brush);
 const flies=particles(76,883),fog=particles(17,317);
 const anchors=[[120,470],[460,284],[417,471],[577,396],[621,503],[170,676],[865,626],[1074,807],[1454,516],[1363,233]];
 return (t,x,y)=>{
  water(t);
  falls(t);
  for(const [a,b,c,d] of fog){
   const drift=unit(a+t*(.017+b*.019)),far=b<.35;
   const mx=(far?55:602)+drift*(far?390:518)+x*9;
   light(mist,mx,550+c*210+sin(5*drift+d*turn)*23+y*6,89+139*d,24+b*54,.092*fade(drift,.38,.38));
  }
  light(warm,942+19*x,197+7*y,246,435,.056+.042*sin(t*.71));
  petals(t,x,y);
  ctx.globalCompositeOperation='lighter';
  for(const [a,b,c,d,e,f] of flies){
   const u=t*(.42+c*.37)+e*turn,depth=.12+pow(f,2)*1.56;
   const px=63+1500*a+27*sin(u*.61)+14*sin(u*1.6+c*13)-x*depth*18;
   const py=186+b*605+26*cos(u*.9)+13*sin(u*1.72+d*7)-y*depth*12;
   const blink=pow(.5+.5*sin(t*(1.2+d*1.59)+c*43+1.3*sin(u)),2.2);
   const r=3.2+depth*8;
   const alpha=(.115+.82*blink)*(.5+depth*.42);
   light(gold,px,py,r,r,alpha);
   if(depth>1.2)light(warm,px,py,2*r,2*r,alpha*.12);
   if(py>676&&px<1120)light(gold,px,1586-py+2*sin(t*2),r*.65,r*1.33,.3*alpha);
  }
  anchors.forEach(([ax,ay],i)=>{
   const v=pow(.5+.5*sin(1.76*t+i*49),2);
   light(gold,ax,ay,10+v*14,10+v*14,.05+.42*v);
  });
 };
}

function beacon(ctx,brush,x,y,pulse,r=20){
 if(pulse<=0)return;
 brush.light(brush.gold,x,y,r,r,pulse);
 brush.light(brush.warm,x,y,r*1.9,r*.13,pulse*.69);
}
function industrial(ctx,img,brush){
 const wires=[[0,404],[368,473],[619,431],[540,482],[661,465],[821,464],[905,445],[1028,468],[1143,452],[1233,458],[1368,475],[1547,477]];
 const pollen=particles(48,725);
 return (t,x,y)=>{
  const {light,warm,mist}=brush;
  for(let i=0;i<4;i++){
   const u=unit(.013*t+i*.27);
   light(mist,u*1800-120+12*x,120+i*52+7*y,147,19,.14*fade(u));
  }
  ctx.globalCompositeOperation='lighter';
  wires.forEach(([ex,ey],i)=>{
   const p=unit(i*.37+t*(.26+(i%3)*.057)),u=clamp(p*1.4);
   const dx=ex-724,dy=ey-289;
   ctx.save();ctx.translate(724+dx*u,289+dy*u);ctx.rotate(Math.atan2(dy,dx));
   light(warm,0,0,21,1.6,.95*fade(u));
   light(warm,0,0,8,6,.71*fade(u));
   ctx.restore();
   beacon(ctx,brush,ex,ey,Math.max(0,1-Math.abs(p-.71)*8),15);
  });
  beacon(ctx,brush,724,289,.55+.21*sin(4*t),40);
  beacon(ctx,brush,1456,282,.8*pow(Math.max(0,sin(t*3.2)),9),13);
  for(const [a,b,c,d] of pollen){
   const u=unit(a+t*(.03+.026*c));
   light(warm,u*1670-40-x*21*d,826-b*225+9*sin(t*.83+37*a)-y*12*d,1+d*4,1+2*c,.67*fade(u)*(.65+.35*cos(11*a+t)));
  }
 };
}

function outpost(ctx,img,brush){
 const vapor=particles(34,288),dust=particles(54,730);
 return (t,x,y)=>{
  const {light,mist,warm}=brush;
  // The two square exhausts on the canteen roof.
  for(const [a,b,c,d] of vapor){
   const u=unit(a+t*(.102+c*.07));
   const sx=b<.58?495:580,sy=b<.58?124:149;
   light(mist,sx+u*105+u*(13*sin(t*.7+6*u)+52*(d-.5))+8*x*u,sy-u*(136+45*b)+6*y*u,
    9+49*u,14+24*u,.19*fade(u,.24,.66));
  }
  light(warm,1024+18*x,297+9*y,304,332,.07+.028*sin(t*.78));
  ctx.globalCompositeOperation='lighter';
  const scan=unit(t*.21);
  light(warm,323+434*scan,451+21*scan,71,22,.33*fade(scan));
  beacon(ctx,brush,947,214,pow(Math.max(0,sin(t*3.4)),8),17);
  for(let i=0;i<7;i++){
   beacon(ctx,brush,332+42*i,535+4*sin(i*.7),.54*pow(.5+.5*sin(3.1*t-.68*i),3),9);
  }
  for(const [a,b,c,d,e] of dust){
   const u=unit(a+t*(.02+c*.033)),v=unit(b-t*.021);
   light(warm,u*1750-90-d*x*24,272+v*601+12*sin(8*u+e*9)-d*y*13,1.5+3*d,1+2*c,
    fade(u)*fade(v)*(.43+.36*cos(a*61+t*1.5)));
  }
 };
}

function orbit(ctx,img,brush){
 const {light,blue,mist}=brush,stars=particles(174,102),curtain=particles(72,165);
 return (t,x,y)=>{
  ctx.globalCompositeOperation='lighter';
  for(const [a,b,c,d,e] of stars){
   const px=a*1610+x*16*d,py=b*323+y*9*d;
   if(Math.abs(px-(875-py*.17))<95)continue;
   const r=1.2+4*d*d;
   light(blue,px,py,r,r,(.38+.31*cos(c*50+t*(.6+1.4*e)))*(.22+.78*d));
  }
  for(const [a,b,c,d] of curtain){
   const px=a*1610+15*sin(12*a+t*.38)+x*10,horizon=390+pow((px-586)/100,2)*1.05+5*y;
   if(Math.abs(px-813)<77)continue;
   const h=(27+c*57)*(.84+.16*sin(20*a+.61*t));
   const glow=.053+.045*cos(t*.94+a*27+d);
   ctx.save();ctx.transform(1,0,(px-570)*.00032,1,px,horizon);
   light(b<.68?blue:mist,0,-h*.52,9+c*20,h,glow);
   ctx.restore();
  }
  // A brief streak crosses only the sky, never the station or the ground.
  for(let i=0;i<2;i++){
   const u=unit(t/(i?14.1:11.4)+(i?.027:.65))*8;
   if(u>=1)continue;
   ctx.save();
   ctx.translate((i?1460:678)-u*310,33+171*u);
   ctx.rotate(-.5);
   light(blue,0,0,9,8,fade(u));
   light(mist,28,0,38,1.1,.92*fade(u));
   light(blue,68,0,80,2,.33*fade(u));
   ctx.restore();
  }
  light(blue,805,113,16,15,pow(Math.max(0,sin(t*2.7)),14)*.78);
  light(brush.gold,873,22,12,12,pow(Math.max(0,sin(t*3.2)),9)*.8);
 };
}

// Keep the full-resolution still on a compositor layer. Only the transparent
// weather/particle overlay repaints, and only while this scene is on screen.
export function landscape(id,img){
 const node=document.createElement('div'),world=document.createElement('div');
 node.className='wall-scene';node.dataset.view=id;
 world.className='wall-landscape';world.append(img);node.append(world);
 const reduced=matchMedia('(prefers-reduced-motion:reduce)');
 const pointer=matchMedia('(pointer:fine) and (hover:hover)');
 let visible=false,playing=false,raf=0,last=0,elapsed=0,dirty=true;
 let w=0,h=0,tx=0,ty=0,x=0,y=0,canvas,ctx,paint;
 const events=new AbortController();
 const listen=(el,name,fn)=>el.addEventListener(name,fn,{signal:events.signal,passive:true});
 function resize(){
  w=innerWidth;h=innerHeight;
  const focus=parseFloat(getComputedStyle(node).getPropertyValue('--focus'))/100;
  const {x:left,y:top,scale}=cover(w,h,focus);
  const ratio=Math.min(devicePixelRatio||1,Math.sqrt(3686400/(w*h)));
  canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
  const rx=canvas.width/w,ry=canvas.height/h;
  ctx.setTransform(rx*scale,0,0,ry*scale,rx*left,ry*top);
 }
 function prepare(){
  canvas=document.createElement('canvas');
  world.append(canvas);
  ctx=canvas.getContext('2d');
  if(ctx)paint=({wuling,industry:industrial,orbit,outpost})[id](ctx,img,brushes(ctx));
 }
 function camera(dt){
  if(!dirty&&x===tx&&y===ty)return;
  x=approach(x,tx,dt,117);y=approach(y,ty,dt,117);
  if(!pointer.matches){world.style.transform='';return}
  // One continuous projection: the near edge travels farther than the
  // horizon. No translucent second copy of the photo at depth boundaries.
  const dx=-x*Math.min(22,w*.0105),dy=-y*Math.min(12,h*.009);
  const shear=dx*.62/h;
  world.style.transform='translate3d('+dx+'px,'+dy+'px,0) perspective('+Math.max(w,h)*1.3+'px) '+
   'rotateX('+(-.55*y)+'deg) rotateY('+(.52*x)+'deg) matrix(1,0,'+shear+',1,0,0) scale(1.041)';
 }
 function frame(now){
  if(!playing)return;
  raf=requestAnimationFrame(frame);
  const diff=now-last;
  if(!dirty&&last&&diff<14)return;
  const dt=last?Math.min(80,diff):16;
  last=now;elapsed+=dt;
  if(dirty)resize();
  camera(dt);dirty=false;
  ctx.save();ctx.resetTransform();ctx.clearRect(0,0,canvas.width,canvas.height);ctx.restore();
  ctx.save();paint(elapsed*.001,x,y);ctx.restore();
 }
 function center(){tx=ty=0}
 function sync(){
  const enabled=visible&&!document.hidden&&!reduced.matches&&!document.body.classList.contains('still');
  if(!enabled){
   playing=false;cancelAnimationFrame(raf);last=0;center();x=y=0;
   if(canvas&&visible&&!document.hidden){
    world.style.transform='';canvas.hidden=true;
   }
   return;
  }
  if(playing)return;
  if(!canvas)prepare();
  if(!ctx)return;
  playing=dirty=true;canvas.hidden=false;
  raf=requestAnimationFrame(frame);
 }
 listen(window,'pointermove',e=>{
  if(!playing||!pointer.matches||e.pointerType!=='mouse')return;
  [tx,ty]=aim(e.clientX,e.clientY,innerWidth,innerHeight);
 });
 listen(document.documentElement,'pointerleave',center);
 listen(window,'blur',center);
 listen(window,'resize',()=>{center();dirty=true});
 listen(pointer,'change',()=>{center();dirty=true});
 listen(reduced,'change',sync);
 listen(document,'visibilitychange',sync);
 const settings=new MutationObserver(sync);
 settings.observe(document.body,{attributes:true,attributeFilter:['class']});
 return {node,show(on){visible=on;sync()},dispose(){
  visible=false;sync();events.abort();settings.disconnect();
 }};
}
