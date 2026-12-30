import {areaBoundary} from './area.js';
import {buildingParts,createRelief} from './relief.js';
import {VectorTile,Pbf} from './lib/vector.js';
const PI=Math.PI, clamp=(v,l,h)=>Math.min(h,Math.max(l,v));
const demo={lat:31.2393,lon:121.4855,name:'上海 · 外滩'};
const source='https://tiles.openfreemap.org/planet';
export function world({lat,lon},zoom){
 const n=2**zoom;
 return [(lon+180)/360*n,(1-Math.asinh(Math.tan(clamp(lat,-85.05,85.05)*PI/180))/PI)/2*n];
}
export function coords(x,y,z){
 const n=2**z;
 return {lat:Math.atan(Math.sinh(PI*(1-2*clamp(y/n,0,1))))*180/PI,lon:((x/n*360%360)+360)%360-180};
}
const layers=['landuse','landcover','park','water','waterway','building','transportation','transportation_name','poi'];
const kind={motorway:1,trunk:1,primary:2,secondary:3,tertiary:3,minor:4,rail:5,transit:5,service:6};
const styles={
  landuse:['#414345'],landcover:['#46504a'],park:['#4c574b'],water:['#202c33','#56666b',1],waterway:[null,'#28383e',3],
  building:['#717271','#383a3c',.85],
  1:[null,'#aaaaa6',6],2:[null,'#90918f',5],3:[null,'#777b7a',3.6],4:[null,'#666969',2.2],5:[null,'#88847a',1.3],6:[null,'#535657',1.1]
};
export function decode(bytes){
 const tile=new VectorTile(new Pbf(bytes));
 const shapes={},labels=[],buildings=[];
 for(const key of layers){
  const layer=tile.layers[key];
  if(!layer) continue;
  for(let i=0;i<layer.length;i++){
   const feature=layer.feature(i),p=feature.properties,k=p.class,unit=512/layer.extent;
   if(key==='poi'||key==='transportation_name'){
    const name=p['name:zh']||p.name;
    if(!name||name.length>16||labels.length>=250)continue;
    const rank=key==='poi'?(['attraction','park','hospital','town_hall','university','stadium','museum','library'].includes(k)?1:9):kind[k]||9;
    if(rank>3)continue;
    const line=feature.loadGeometry()[0],pt=line?.[Math.floor(line.length/2)];
    if(pt&&pt.x>=0&&pt.x<layer.extent&&pt.y>=0&&pt.y<layer.extent)labels.push({name,x:pt.x*unit,y:pt.y*unit,rank:key==='poi'?0:rank});
    continue;
   }
   const type=key==='transportation'?(Object.hasOwn(kind,k)?kind[k]:0):key;
   if(!type)continue;
   const path=shapes[type]??=new Path2D();
   const barrier=p.brunnel==='tunnel'||p.brunnel==='bridge'||feature.type!==2?null:
    type==='waterway'?'stream':type<=2?'artery':type===3?'street':type===4?'lane':null;
   const boundary=barrier?(shapes[barrier]??=new Path2D()):null;
   const coast=type==='water'?(shapes.coast??=new Path2D()):null;
   const geometry=feature.loadGeometry();
   if(key==='building')buildingParts(buildings,geometry,p,unit);
   for(const ring of geometry){
    if(!ring.length)continue;
    path.moveTo(ring[0].x*unit,ring[0].y*unit);
    for(let j=1;j<ring.length;j++)path.lineTo(ring[j].x*unit,ring[j].y*unit);
    if(feature.type===3)path.closePath();
    if(boundary){
     boundary.moveTo(ring[0].x*unit,ring[0].y*unit);
     for(let j=1;j<ring.length;j++)boundary.lineTo(ring[j].x*unit,ring[j].y*unit);
    }
    if(coast){
     // Ignore the artificial closing edges at the tile buffer.
     const bounds=layer.extent;
     coast.moveTo(ring[0].x*unit,ring[0].y*unit);
     for(let j=1;j<ring.length;j++){
      const a=ring[j-1],b=ring[j];
      const seam=(a.x===b.x&&(b.x<=0||b.x>=bounds))||(a.y===b.y&&(b.y<=0||b.y>=bounds));
      if(seam)coast.moveTo(b.x*unit,b.y*unit);
      else coast.lineTo(b.x*unit,b.y*unit);
     }
    }
   }
  }
 }
 return {shapes,labels,buildings};
}
// The selection follows the local road network, not an administrative border.
const graphite={
 landuse:['#414043'],landcover:['#474849'],park:['#4b504e'],water:['#29333e','#716e68',1.5],waterway:[null,'#2d3942',3],
 building:['#79797b','#4f4c4a',.63],
 1:[null,'#777477',4.2],2:[null,'#6c696b',3.7],3:[null,'#626063',2.8],4:[null,'#595758',2],5:[null,'#8a8074',1.1],6:[null,'#504d51',1]
};
export function radar(notify,labels=true,layout='ring',onLocation=()=>{}){
 const canvas=document.querySelector('#terrain'),surface=canvas.getContext('2d',{alpha:false});
 const scale=canvas.width/512,pad=112;
 const buffer=globalThis.OffscreenCanvas?new OffscreenCanvas(canvas.width+2*pad*scale,canvas.width+2*pad*scale):null;
 const ctx=buffer?buffer.getContext('2d',{alpha:false}):surface;
 let cache,area,revision=0,queued=0,wheelStep=0;
 const el=id=>document.getElementById(id);
 const district=el('district');
 const relief=createRelief(el('district-floor'),el('district-buildings'));
 const landmarks=[0,1,2].map(n=>el('landmark-'+n));
 const tiles=new Map();
 let origin={...demo},view={...origin},zoom=15,isLocal=true,gen=0,meta=null,tracker=null;
 let drag=null,cacheTimer,azimuth=0,lastGood=null;
 function tileURL(){
  if(!meta)meta=fetch(source,{referrerPolicy:'no-referrer',signal:AbortSignal.timeout(9000)})
    .then(r=>{if(!r.ok)throw Error();return r.json()})
    .then(j=>{
     const url=j.tiles?.[0];
     if(!url||!url.startsWith(source+'/')||!url.includes('{z}/{x}/{y}'))throw Error();
     return url;
    }).catch(e=>{meta=null;throw e});
  return meta;
 }
 // Leave room underneath the beacon for its caption and the lower controls.
 // Keep the optical offset in the projection so it does not move the GPS fix.
 const lift=()=>layout==='terminal'?39:0;
 function geo(){
  const z=14, [cx,cy]=world(view,z), step=512*2**(zoom-z);
  return {z,cx,cy:cy+lift()/step,step,r:256/step};
 }
 function constrain(){
  if(!isLocal)return;
  const {cx,cy,r,z,step}=geo();
  view=coords(clamp(cx,13720+r,13722-r),clamp(cy,6693+r,6695-r)-lift()/step,z);
 }
 function tileKey(x,y,z){return [z,(x+2**z)%2**z,y].join('/')}
 function visible({z,cx,cy,step},margin=0){
  const r=(256+margin)/step,list=[];
  for(let y=Math.floor(cy-r);y<=Math.floor(cy+r);y++){
   for(let x=Math.floor(cx-r);x<=Math.floor(cx+r);x++){
    if(y<0||y>=2**z)continue;
    if(isLocal&&(x<13720||x>13721||y<6693||y>6694))continue;
    const key=tileKey(x,y,z);
    list.push({x,y,z,key,px:256+(x-cx)*step,py:256+(y-cy)*step,step});
   }
  }
  return list;
 }
 async function fetchTile({x,y,z,key},signal){
  if(tiles.has(key))return;
  const local=x>=13720&&x<=13721&&y>=6693&&y<=6694&&z===14;
  const url=local?'./assets/bund/'+x+'-'+y+'.pbf':(await tileURL()).replace('{z}',z).replace('{x}',(x+2**z)%2**z).replace('{y}',y);
  const response=await fetch(url,{signal:AbortSignal.any([signal,AbortSignal.timeout(12000)]),cache:local?'default':'no-store',referrerPolicy:'no-referrer'});
  if(!response.ok)throw Error();
  const bytes=new Uint8Array(await response.arrayBuffer());
  if(signal.aborted)return;
  const parsed=decode(bytes);
  if(tiles.size>=48)tiles.delete(tiles.keys().next().value);
  tiles.set(key,parsed);revision++;
 }
 // Keep a district fixed to the selected geographic point while panning.
 // Re-evaluate the scale near the zoom extremes to avoid flooding the dial.
 function positionDistrict(x,y,z,step,ax,ay,large,preview){
  if(!large||Math.abs(ax-256)>520||Math.abs(ay-256)>520){district.hidden=true;return}
  const ratio=Math.min(1.16,Math.max(.78,step/1024)),unit=step/ratio;
  if(!area||area.point!==origin||(!preview&&area.unit!==unit)||area.revision!==revision){
   const streets=[];
   for(const {key,px,py} of visible({z,cx:x,cy:y,step:unit})){
    const tile=tiles.get(key);
    if(tile)streets.push({shapes:tile.shapes,buildings:tile.buildings,s:unit/512,px:px-256,py:py-256});
   }
   const boundary=areaBoundary(streets);
   const pixelsPerMeter=unit*2**z/(40075016.686*Math.cos(origin.lat*PI/180));
   relief.set(streets,boundary,pixelsPerMeter);
   area={point:origin,unit,revision,boundary};
  }
  district.hidden=!area.boundary;
  district.style.left=ax/5.12+'%';district.style.top=ay/5.12+'%';
  district.style.transform='translate(-50%,-50%) scale('+step/area.unit+')';
 }
 function renderBase(g,large){
  const {cx,cy,z,step}=g,extra=buffer?pad:0;
  const list=visible(g,extra);
  const offset=extra*scale;
  ctx.setTransform(scale,0,0,scale,offset,offset);
  ctx.fillStyle='#343638';ctx.fillRect(-extra,-extra,512+2*extra,512+2*extra);
  for(const {px,py,key} of list){
   const tile=tiles.get(key);if(!tile)continue;
   const s=step/512;
   ctx.save();ctx.translate(px,py);ctx.scale(s,s);
   ctx.beginPath();ctx.rect(-.23,-.23,512.46,512.46);ctx.clip();
   ctx.lineJoin='round';ctx.lineCap='round';
   for(const type of ['landuse','landcover','park','waterway','water','building',6,5,4,3,2,1]){
    const path=tile.shapes[type];if(!path)continue;
    const [fill,line,width]=(large?graphite:styles)[type];
    if(fill){
     if(large&&type==='building'){
      ctx.save();ctx.translate(.4/s,4.4/s);ctx.fillStyle='#25252a';ctx.fill(path);
      ctx.translate(-.2/s,-1.4/s);ctx.fillStyle='#b3afa1';ctx.fill(path);ctx.restore();
     }
     ctx.fillStyle=fill;ctx.fill(path,'nonzero');
     if(large&&type==='building'){
      ctx.save();ctx.clip(path);ctx.beginPath();
      const start=-320+((px*.625-py+320*s)%4.2)/s;
      for(let dy=start;dy<512;dy+=4.2/s){ctx.moveTo(0,dy);ctx.lineTo(512,dy+320)}
      ctx.lineWidth=1.27/s;ctx.strokeStyle='#e4e2cf28';ctx.stroke();ctx.restore();
     }
    }
    if(line){
     ctx.lineWidth=width/Math.sqrt(s);
     if(type<=4){
      ctx.strokeStyle='#303234';ctx.lineWidth+=2/s;ctx.stroke(path);ctx.lineWidth-=2/s;
     }
     ctx.strokeStyle=line;ctx.stroke(path);
    }
   }
   ctx.restore();

  }
  ctx.beginPath();
  for(let i=-3;i<15;i++){
   const u=i*48-((cx*step)%48),v=i*48-((cy*step)%48);
   ctx.moveTo(u,-extra);ctx.lineTo(u,512+extra);ctx.moveTo(-extra,v);ctx.lineTo(512+extra,v);
  }
  ctx.strokeStyle=large?'#dadaca0d':'#dadaca19';ctx.lineWidth=.85;ctx.stroke();
  if(large){
   const water=new Path2D(),coast=new Path2D();
   let hasWater=false;
   for(const {px,py,key} of list){
    const shapes=tiles.get(key)?.shapes;if(!shapes?.water)continue;
    const s=step/512,matrix=new DOMMatrix([s,0,0,s,px,py]);
    water.addPath(shapes.water,matrix);coast.addPath(shapes.coast,matrix);hasWater=true;
   }
   if(hasWater){
    // Render across tile boundaries so the contours follow the shore continuously.
    ctx.save();ctx.clip(water);ctx.lineJoin='round';ctx.lineCap='round';
    ctx.fillStyle='#29343e';ctx.fillRect(-extra,-extra,512+2*extra,512+2*extra);
    for(let i=5;i>0;i--){
     ctx.lineWidth=i*18+1.1;ctx.strokeStyle='#8eacbd8c';ctx.stroke(coast);
     ctx.lineWidth=i*18;ctx.strokeStyle='#29343e';ctx.stroke(coast);
    }
    ctx.restore();
    ctx.strokeStyle='#e9d68c66';ctx.lineWidth=1.45;ctx.stroke(coast);
   }
  }
  cache={cx,cy,step,revision,origin,large};
 }
 function draw(preview=false){
  const large=layout==='terminal',g=geo();
  const {cx,cy,z,step}=g,[x,y]=world(origin,z);
  let offset=x-cx;
  if(Math.abs(offset)>2**(z-1))offset-=Math.sign(offset)*2**z;
  const ax=256+offset*step,ay=256+(y-cy)*step;
  // While a wheel gesture is in flight, sample the cached map at the new
  // projection. Text and the pin are always drawn at native resolution.
  let factor=cache?cache.step/step:1;
  let dx=cache?(cx-cache.cx)*cache.step:0,dy=cache?(cy-cache.cy)*cache.step:0;
  const fits=256*factor+Math.max(Math.abs(dx),Math.abs(dy))<=256+pad;
  if(!buffer||!cache||cache.revision!==revision||cache.large!==large||cache.origin!==origin||
    !fits||factor<.5||(!preview&&factor!==1)){
   renderBase(g,large);
   dx=dy=0;factor=1;
  }
  if(buffer){
   const span=canvas.width*factor;
   surface.setTransform(1,0,0,1,0,0);
   surface.drawImage(buffer,Math.round((256+pad+dx)*scale-span/2),Math.round((256+pad+dy)*scale-span/2),
    span,span,0,0,canvas.width,canvas.height);
  }
  surface.setTransform(scale,0,0,scale,0,0);
  positionDistrict(x,y,z,step,ax,ay,large,preview&&factor!==1);
  const used=labels?paintLabels(surface,g,ax,ay,large):0;
  for(let i=used;i<landmarks.length;i++)landmarks[i].hidden=true;
  updateMarker(ax,ay,large,z,step);
 }
 function paintLabels(ctx,g,ax,ay,large){
   const seen=[],tags=[];
   for(const {px,py,key,step} of visible(g)){
    const tile=tiles.get(key);if(!tile)continue;
    for(const t of tile.labels){
     const x=px+t.x*step/512,y=py+t.y*step/512;
     if(x<75||x>437||y<75||y>437)continue;
     tags.push({name:t.name,rank:t.rank,x,y});
    }
   }
   ctx.lineWidth=3;ctx.font='600 16px "Microsoft YaHei UI",sans-serif';ctx.textAlign='center';ctx.lineJoin='round';
   for(const t of tags.sort((a,b)=>a.rank-b.rank||a.name.length-b.name.length)){
    if(large&&((Math.abs(t.x-ax)<45&&t.y<ay)||t.y>351||t.y<116||Math.hypot(t.x-ax,t.y-ay-19)<85))continue;
    if(Math.hypot(t.x-256,t.y-256)>181||Math.hypot(t.x-ax,t.y-ay)<(40+Math.min(t.name.length*8,55))||seen.some(a=>a.name===t.name||Math.hypot((t.x-a.x)*.47,t.y-a.y)<62))continue;
    if(large){
     // Names are mounted above the translucent relief so the hatch never
     // washes out a caption. Reserve space for the floating location title.
     const tx=clamp(ax,154,358)-16,ty=clamp(ay+41,143,338);
     if(Math.abs(t.x-tx)<65+Math.min(56,6*t.name.length)&&Math.abs(t.y-ty)<33)continue;
     const tag=landmarks[seen.length];
     if(tag.textContent!==t.name)tag.textContent=t.name;
     tag.style.left=t.x/5.12+'%';tag.style.top=t.y/5.12+'%';
     tag.classList.toggle('poi',t.rank===0);
     tag.hidden=false;
     seen.push(t);if(seen.length===landmarks.length)break;
     continue;
    }
    if(t.rank===0){
     ctx.save();ctx.translate(t.x,t.y-23);ctx.rotate(PI/4);
     ctx.shadowColor='#0c1017';ctx.shadowBlur=3*scale;
     ctx.fillStyle='#eff0ed';ctx.fillRect(-7,-7,14,14);
     ctx.shadowBlur=0;ctx.fillStyle='#34373a';ctx.fillRect(-4,-4,8,8);
     ctx.restore();
    }
    ctx.strokeStyle='#14161bbc';ctx.strokeText(t.name,t.x,t.y,110);
    ctx.fillStyle=t.rank===0?'#fafaf6':'#d9dcdfea';ctx.fillText(t.name,t.x,t.y,110);
    seen.push(t);if(seen.length===5)break;
   }
   return large?seen.length:0;
 }
 const title=el('zone').closest?.('.map-title');
 function label(id,value){
  const node=el(id);
  if(node&&node.textContent!==value)node.textContent=value;
 }
 let shownOrigin;
 function updateMarker(ax,ay,large,z,step){
  const centerY=large?269:256;
  const distance=Math.hypot(ax-256,ay-centerY),ratio=Math.min(1,218/(distance||1));
  const marker=el('pointer');
  marker.style.left=((256+(ax-256)*ratio)/5.12)+'%';marker.style.top=((centerY+(ay-centerY)*ratio)/5.12)+'%';
  const heading=Number.isFinite(origin.heading)?azimuth:large?231:0;
  marker.style.setProperty('--bearing',(distance>218?Math.atan2(ay-centerY,ax-256)*180/PI+90:heading)+'deg');
  marker.classList.toggle('outside',distance>218);
  label('zone',origin.name);
  label('region-name',origin.name);
  if(shownOrigin!==origin){
   shownOrigin=origin;
   onLocation(isLocal?null:origin);
  }
  label('map-zoom',String(zoom).padStart(2,'0'));
  if(large&&title){
   title.style.setProperty('--markerX',clamp(ax/5.12,30,70)+'%');
   title.style.setProperty('--markerY',clamp(ay/5.12+8.1,28,66)+'%');
  }
  const plus=el('zoom-in'),minus=el('zoom-out');
  if(plus.disabled!==(zoom>=17))plus.disabled=zoom>=17;
  if(minus.disabled!==(zoom<=13.5))minus.disabled=zoom<=13.5;
  label('zoom-level',zoom.toFixed(1).replace('.0','')+'×');
  label('scale',Math.round(40075016*Math.cos(view.lat*PI/180)/(2**z*step)*60)+' m');
 }
 function status(msg){el('map-status').textContent=msg;el('map-status').hidden=!msg}
 async function update(rollback){
  if(queued){cancelAnimationFrame(queued);queued=wheelStep=0}
  clearTimeout(cacheTimer);constrain();
  const id=++gen;
  tracker?.abort();tracker=new AbortController();
  const current=visible(geo()),missing=current.filter(t=>!tiles.has(t.key));
  if(!missing.length){lastGood=null;draw();status('');return true}
  if(!rollback)draw();
  status('接入地图中…');
  const result=await Promise.allSettled(missing.map(t=>fetchTile(t,tracker.signal)));
  if(id!==gen)return false;
  const failed=result.some(t=>t.status==='rejected');
  if(failed&&rollback){
   origin=rollback.origin;lastGood=null;view=rollback.view;isLocal=rollback.local;zoom=rollback.zoom;azimuth=rollback.azimuth;
   meta=null;status('');draw();notify('地图服务暂时无法连接，已保留原地图');return false;
  }
  if(!failed)lastGood=null;
  status(failed?'地图未载入 · 点击重试':'');draw();return !failed;
 }
 // A high-polling-rate mouse or touchpad can send multiple events between
 // two frames. Only render the latest view and postpone network work.
 function scheduleDraw(){
  if(queued)return;
  queued=requestAnimationFrame(()=>{
   queued=0;
   if(wheelStep){
    zoom=clamp(zoom+wheelStep,13.5,17);
    wheelStep=0;constrain();
   }
   draw(true);
   clearTimeout(cacheTimer);
   cacheTimer=setTimeout(()=>{
    const g=geo();
    if(visible(g).some(t=>!tiles.has(t.key)))update();
    else{
     if(cache.step!==g.step)draw();
     status('');
    }
   },110);
  });
 }
 function pan(dx,dy){
  const {z,cx,cy,step}=geo();
  view=coords(cx+dx/step,cy+(dy-lift())/step,z);
  constrain();
  scheduleDraw();
 }
 function changeZoom(diff){
  const value=clamp(zoom+diff,13.5,17);
  if(value===zoom)return;
  zoom=value;update();
 }
 function reset(){view={...origin};zoom=15;update()}
 function select(point,local=false){
  const old=lastGood??{view,origin,local:isLocal,zoom,azimuth};
  lastGood=old;
  origin={lat:point.lat,lon:point.lon,name:point.name,heading:point.heading};view={...origin};isLocal=local;zoom=15;
  azimuth=Number.isFinite(point.heading)?point.heading:0;
  if(local)for(const key of tiles.keys())if(!/^14\/1372[01]\/669[34]$/.test(key))tiles.delete(key);
  return update(old);
 }
 el('zoom-in').onclick=()=>changeZoom(.5);
 el('zoom-out').onclick=()=>changeZoom(-.5);
 el('map-status').onclick=()=>update();
 canvas.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;
  canvas.setPointerCapture(e.pointerId);
  const {width,height}=canvas.getBoundingClientRect();
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,width,height};
 });
 canvas.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const {width,height}=drag;
  pan((drag.x-e.clientX)*512/width,(drag.y-e.clientY)*512/height);
  drag.x=e.clientX;drag.y=e.clientY;
 });
 canvas.onlostpointercapture=()=>{drag=null};
 canvas.addEventListener('wheel',e=>{
  if(e.ctrlKey||Math.abs(e.deltaY)<3)return;
  e.preventDefault();
  wheelStep=clamp(zoom+wheelStep+(e.deltaY<0?.5:-.5),13.5,17)-zoom;
  if(wheelStep)scheduleDraw();
 },{passive:false});
 canvas.addEventListener('keydown',e=>{
  const dir={ArrowLeft:[-42,0],ArrowRight:[42,0],ArrowUp:[0,-42],ArrowDown:[0,42]}[e.key];
  if(dir){e.preventDefault();pan(...dir)}
  if(e.key==='+'||e.key==='=')changeZoom(.5);
  if(e.key==='-')changeZoom(-.5);
  if(e.key==='Home')reset();
 });
 canvas.addEventListener('dblclick',()=>changeZoom(.5));
 // Keep the offline tiles available for rollback even if a location fix
 // arrives before the first local tile has finished loading.
 const ready=update();
 function tilt(x,y){
  if(!district.hidden)relief.tilt(x,y);
 }
 return {ready,select,reset,tilt,setLayout(v){if(v!==layout){layout=v;draw()}},setLabels(value){if(value!==labels){labels=value;draw()}},offline:()=>select(demo,true),current:()=>({...view,zoom}),name:()=>origin.name};
}
