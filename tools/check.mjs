import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {coords,world,radar,decode} from '../site/map.js';
import {buildingParts,projectBuildings,elevation} from '../site/relief.js';
import {locateOnce} from '../site/location.js';
import {weatherRegion,conditionsAt} from '../site/wallpaper.js';
import {icon,keyIcon} from '../site/icons.js';
import './check-mail.mjs';
import './check-area.mjs';
import {aim,approach} from '../site/parallax.js';
process.chdir(fileURLToPath(new URL('..',import.meta.url)));
await import('./check-scenery.mjs');
assert.deepEqual(aim(960,540,1920,1080),[0,0]);
assert.deepEqual(aim(0,1080,1920,1080),[-1,1]);
assert.deepEqual(aim(1921,-20,1920,1080),[1,-1]);
assert.deepEqual(aim(384,192,512,768),[.5,-.5]);
for(const fps of [30,60,90,120,144]){
 const dt=1000/fps;
 let x=0;
 for(let i=0;i<fps/3;i++){
  const next=approach(x,1,dt,53);
  assert(next>=x&&next<=1);
  x=next;
 }
 assert(Math.abs(x-approach(0,1,1000/3,53))<1e-6);
 for(let i=0;i<fps;i++)x=approach(x,0,dt,73);
 assert.equal(x,0);
}
console.log('Pointer normalization, limits, frame-rate independence and idle return OK');
globalThis.matchMedia=()=>({matches:false});
const {defaults,validate,webURL,pathFor,glyphs,engines,syncSpaces,timerAction,switchTimer}=await import('../site/model.js');
const {launchGroup}=await import('../site/organizer.js');
const {siteOrder,bankPoint}=await import('../site/terminal.js');
for(let slot=-1;slot<=5;slot++){
 const a=bankPoint(slot,0),b=bankPoint(slot,1);
 assert(a.every(Number.isFinite)&&b.every(Number.isFinite));
 assert(a[0]+a[2]<b[0]&&b[0]+b[2]<100);
 for(const col of [0,1]){
  const [,top,,height]=bankPoint(slot,col);
  assert(top+height<bankPoint(slot+1,col)[1]);
 }
}
assert.deepEqual(siteOrder('terminal',12),[4,0,1,2,3,6,5,8,7,9,10,11]);
assert.deepEqual(siteOrder('ring',12),Array.from({length:12},(_,i)=>i));
for(const f of await readdir('site')){
 if(f.endsWith('.js'))execFileSync(process.execPath,['--check','site/'+f]);
}
const manifest=JSON.parse(await readFile('manifest.json','utf8'));
assert.equal(manifest.manifest_version,3);
assert.equal(manifest.chrome_url_overrides.newtab,'index.html');
assert.deepEqual(manifest.permissions,['geolocation']);
assert.equal(manifest.version,JSON.parse(await readFile('package.json','utf8')).version);
assert(!manifest.host_permissions);
assert.deepEqual(manifest.optional_host_permissions,['https://mail.google.com/*']);
for(const [n,f] of Object.entries(manifest.icons)){
 const b=await readFile('site/'+f);assert.equal(b.readUInt32BE(16),+n);assert.equal(b.readUInt32BE(20),+n);
}
const html=await readFile('site/index.html','utf8');
assert.match(html,/<body\b[^>]*class="scenic"/);
assert.match(html,/<main id="screen"[^>]*\binert\b/);
assert.doesNotMatch(html,/<(?:section id="wallpaper"|button id="restore")[^>]*\b(?:hidden|inert)\b/);
assert.match(html,/<button id="recenter" data-go="locate" data-ico="target"[^>]*aria-label="定位到当前位置"/);
assert.doesNotMatch(html,/<script(?![^>]*src=)|\son\w+=/i);
assert.deepEqual(validate(defaults),defaults);
{
 const legacy=validate({sites:defaults.sites,note:'draft',todos:[{text:'a',done:false}]});
 assert.deepEqual(legacy.spaces,defaults.spaces);
 assert.equal(legacy.note,'draft');
 assert.equal(legacy.todos[0].text,'a');
 assert.deepEqual(legacy.reading,[]);
 assert.deepEqual(validate({...legacy,spaces:[]}).spaces,[]);
 const url=legacy.sites[3][1],replacement='https://example.org/';
 legacy.sites.reverse();
 assert.deepEqual(validate(legacy).spaces,defaults.spaces);
 legacy.sites[6][1]=replacement;
 syncSpaces(legacy,url,replacement);
 assert(legacy.spaces[0].urls.includes(replacement));
 assert(!legacy.spaces[0].urls.includes(url));
 legacy.sites[6][1]=url;
 syncSpaces(legacy,replacement);
 assert(!legacy.spaces[0].urls.includes(replacement));
 const saved=validate({...legacy,reading:[{url,read:true},{url:'github.com'},{url:'javascript:bad'}],
  spaces:[{name:'abc',urls:[url,url,replacement,'file:///x']},{name:'empty',urls:[]}]});
 assert.deepEqual(saved.spaces,[{name:'abc',urls:[url]}]);
 assert.deepEqual(saved.reading,[{url,read:true,title:'github.com'}]);
 assert.deepEqual(validate(JSON.parse(JSON.stringify(saved))),saved);
 const opened=[];
 assert.deepEqual(await launchGroup([url,url,replacement,'file:///x'],async options=>{
  if(options.url===replacement)throw Error('denied');
  opened.push(options);
 }),[replacement,'file:///x']);
 assert.deepEqual(opened,[{url,active:false}]);
 assert.deepEqual(await launchGroup([url],null,()=>null),[url]);
 const timer=legacy.timer;
 assert.equal(timerAction(timer),'开始专注');
 switchTimer(timer,1000);
 assert.equal(timerAction(timer),'暂停专注');
 switchTimer(timer,7000);
 assert.equal(timer.left,1494);
 assert.equal(timerAction(timer),'继续专注');
 switchTimer(timer,10000);
 assert.equal(timer.end,1504000);
 console.log('Legacy imports, workspace links, group launch (simulated), reading list and timer OK');
}
assert.deepEqual(Object.keys(engines),['Google','Bing']);
for(const engine of Object.keys(engines))assert.equal(validate({...defaults,engine}).engine,engine);
for(const engine of ['百度','DuckDuckGo','toString'])assert.equal(validate({...defaults,engine}).engine,defaults.engine);
assert.equal(defaults.autoLocate,true);
assert.equal(validate({...defaults,autoLocate:undefined}).autoLocate,true);
assert.equal(validate({...defaults,autoLocate:false}).autoLocate,false);
assert(manifest.content_security_policy.extension_pages.includes('https://api.open-meteo.com'));
{
 const originalFetch=globalThis.fetch;
 const region=weatherRegion({lat:31.2393,lon:121.4855,name:'当前位置'});
 assert.deepEqual(region,{lat:'31.2',lon:'121.5',name:'当前位置'});
 try{
  let current={temperature_2m:18.7,is_day:0,weather_code:0};
  globalThis.fetch=async (url,options)=>{
   const query=new URL(url);
   assert.equal(query.origin,'https://api.open-meteo.com');
   assert.deepEqual(Object.fromEntries(query.searchParams),{latitude:'31.2',longitude:'121.5',current:'temperature_2m,weather_code,is_day'});
   assert.equal(options.credentials,'omit');
   return Response.json({current});
  };
  assert.deepEqual(await conditionsAt(region),{temp:'19°',label:'晴',icon:'moon'});
  current={temperature_2m:-3.2,is_day:1,weather_code:73};
  assert.deepEqual(await conditionsAt(region),{temp:'-3°',label:'中雪',icon:'snow'});
  current={};
  await assert.rejects(conditionsAt(region),/Invalid weather/);
  globalThis.fetch=async()=>new Response('',{status:503});
  await assert.rejects(conditionsAt(region),/Weather unavailable/);
 }finally{globalThis.fetch=originalFetch}
 console.log('Automatic location defaults, weather area rounding, night, snow and unavailable data OK');
}
assert.equal(defaults.layout,'terminal');
for(const avatar of ['admin','admin-m','classic'])assert.equal(validate({...defaults,avatar}).avatar,avatar);
for(let slot=0;slot<12;slot++)assert.notEqual(icon(keyIcon(slot)),icon('globe'));
const sources=await readFile('site/assets/official/SOURCES.txt','utf8');
for(const file of ['festival-f.jpg','festival-m.jpg','frontier.jpg','operators.jpg','industry.jpg','wuling.jpg']){
 assert(sources.includes(file+'  https://'));
 const photo=await readFile('site/assets/official/'+file);
 assert.equal(photo.readUInt16BE(),0xffd8);
}
assert.equal(validate({...defaults,avatar:'../foo',layout:'test'}).avatar,'admin');
assert.equal(validate({...defaults,avatar:'chen',layout:'ring'}).layout,'ring');
assert.match(html,/href="terminal.css"/);
for(const g of glyphs)if(g!=='globe')assert.notEqual(icon(g),icon('globe'),g);
for(const v of ['javascript:alert(1)','file:///tmp/test.htm','https://name:secret@example.org','a phrase','data:text/html,test','ftp://example.org'])assert.equal(webURL(v),'');
assert.equal(webURL('example.org'),'https://example.org/');
assert.equal(webURL('localhost:4176'),'https://localhost:4176/');
assert.throws(()=>validate({sites:[]}));
assert.equal(validate({...defaults,latitude:35}).latitude,undefined);
for(const a of [-90,0,90,180])assert(pathFor(a).startsWith('polygon('));
console.log('Manifest, icons, links, backup and menu OK');
const test={lat:39.905,lon:116.39};
const device={getCurrentPosition(cb,fail,options){
 assert(options.timeout>0);
 assert.equal(options.maximumAge,0);
 cb({coords:{latitude:test.lat,longitude:test.lon,heading:23}});
}};
const point=await locateOnce(device);
assert.deepEqual(point,{...test,heading:23,name:'当前位置'});
for(const [code,text] of [[1,/授权/],[2,/设备/],[3,/超时/]]){
 await assert.rejects(locateOnce({getCurrentPosition:(cb,fail)=>fail({code})}),text);
}
await assert.rejects(locateOnce(null),/无法提供定位/);
await assert.rejects(locateOnce({getCurrentPosition:cb=>cb({coords:{latitude:90,longitude:0}})}),/范围/);
for(const p of [test,{lat:-30,lon:-177},{lat:31.2393,lon:121.4855},{lat:0,lon:0}]){
 const [x,y]=world(p,14),b=coords(x,y,14);
 assert(Math.abs(p.lat-b.lat)<1e-8&&Math.abs(p.lon-b.lon)<1e-8);
}
console.log('One-shot location and errors (simulated), coordinate projection OK');
globalThis.DOMMatrix=class{constructor(m){assert.equal(m.length,6)}};
globalThis.Path2D=class{lines=0;addPath(path){assert(path instanceof Path2D);this.lines+=path.lines}rect(){}moveTo(){}lineTo(){this.lines++}closePath(){}};
const folder='site/assets/bund/';
const names=await readdir(folder);
assert.equal(names.length,4);
const districtHeights=new Set();
for(const f of names){
 const {shapes,labels,buildings}=decode(await readFile(folder+f));
 assert(shapes.building.lines>100&&shapes.water.lines>0&&shapes.coast.lines>0&&shapes[3].lines>0&&labels.length>0);
 assert(buildings.length>100);
 for(const b of buildings){
  assert(Number.isFinite(b.top)&&b.top>b.base&&b.base>=0);
  districtHeights.add(b.top);
 }
}
assert(districtHeights.size>20);
const square=(x,y,s)=>[[x,y],[x+s,y],[x+s,y+s],[x,y+s],[x,y]].map(([x,y])=>({x,y}));
const parts=[];
const geometry=[square(0,0,12),square(3,3,5).reverse(),square(30,0,8)];
for(const invalid of [{},{render_height:0},{render_height:9,hide_3d:true},{render_height:6,render_min_height:8}]){
 buildingParts(parts,geometry,invalid,1);
}
assert.equal(parts.length,0,'Unknown, invalid and hidden heights must remain flat');
buildingParts(parts,geometry,{render_height:32,render_min_height:8},1);
assert.equal(parts.length,2);
assert.equal(parts[0].rings.length,2,'Preserve the interior courtyard');
const tile={buildings:parts,s:1,px:0,py:0};
const towers=projectBuildings([tile,tile],[[-5,-5],[15,-5],[15,15],[-5,15]],.5);
assert.equal(towers.length,1,'Exclude outside and buffered duplicate footprints');
assert.equal(towers[0].edges.length,8);
assert.equal(towers[0].high,elevation(32,.5));
assert.equal(towers[0].low,elevation(8,.5));
assert(elevation(5,.5)<elevation(12,.5)&&elevation(12,.5)<elevation(36,.5));
assert(elevation(12,.5)<elevation(12,1)&&elevation(600,4)<=46);
console.log(districtHeights.size+' tile heights, grouped footprints, courtyards, bases, height scaling and planar fallback OK');
const local=new Map(),frames=new Map();
let scheduled=0,reads=0,basePasses=0,blits=0,measures=0,roofs=0;
globalThis.requestAnimationFrame=cb=>{frames.set(++scheduled,cb);return scheduled};
globalThis.cancelAnimationFrame=id=>frames.delete(id);
function frame(){
 assert.equal(frames.size,1);
 const [id,cb]=frames.entries().next().value;
 frames.delete(id);cb();
}
function context(w=0,h=0){
 return new Proxy({
  createLinearGradient(){return {addColorStop(){}}},
  createPattern(){return {setTransform(){roofs++}}},
  drawImage(){blits++},
  setTransform(){if(w>960)basePasses++},
  getImageData(){reads++;return {data:new Uint8ClampedArray(w*h*4)}}
 },{get:(obj,key)=>obj[key]??(()=>{})});
}
globalThis.OffscreenCanvas=class{
 constructor(width,height){this.width=width;this.height=height}
 getContext(){return context(this.width,this.height)}
};
const element=id=>{
 if(!local.has(id))local.set(id,{style:{setProperty(){}},classList:{toggle(){}},getContext:()=>context(),addEventListener(type,cb){this[type]=cb},setPointerCapture(){},getBoundingClientRect(){measures++;return {width:512,height:512}},width:960});
 return local.get(id);
};
globalThis.document={getElementById:element,querySelector:element};
let fail=false,remote=0;
const sample=await readFile(folder+names[0]);
globalThis.fetch=async url=>{
 if(url.startsWith('./assets/'))return new Response(await readFile('site/'+url));
 remote++;
 if(fail)throw Error('disconnected');
 if(url.endsWith('/planet'))return Response.json({tiles:['https://tiles.openfreemap.org/planet/test/{z}/{x}/{y}.pbf']});
 assert.match(url,/^https:\/\/tiles\.openfreemap\.org\/planet\/test\/14\/\d+\/\d+.pbf$/);
 return new Response(sample);
};
const messages=[];
const locations=[];
const map=radar(s=>messages.push(s),true,'ring',location=>locations.push(location));
assert.equal(element('recenter').onclick,undefined,'The locator must not reset the previous view before positioning');
assert(await map.offline());
assert.equal(remote,0);
map.setLayout('terminal');
assert.equal(element('map-zoom').textContent,'15');
assert.equal(remote,0);
assert.equal(map.name(),'上海 · 外滩');
const canvas=element('#terrain');
const district=element('district'),pin=element('pointer');
assert.equal(district.hidden,false);
assert(roofs>0);
const beforeTilt={reads,basePasses,blits,roofs};
map.tilt(1,-1);
assert(roofs>beforeTilt.roofs);
assert.deepEqual({reads,basePasses,blits},{reads:beforeTilt.reads,basePasses:beforeTilt.basePasses,blits:beforeTilt.blits});
const afterTilt=roofs;
map.tilt(.998,-.999);
assert.equal(roofs,afterTilt);
map.tilt(0,0);
assert(Math.abs(parseFloat(pin.style.top)-217/5.12)<.01);
assert.equal(district.style.top,pin.style.top);
const startingLatitude=map.current().lat;
assert(reads>0&&basePasses>0&&blits>0);
const before={reads,basePasses,blits};
canvas.pointerdown({pointerId:1,button:0,clientX:0,clientY:0});
for(let i=1;i<=48;i++)canvas.pointermove({pointerId:1,clientX:i,clientY:0});
assert.equal(blits,before.blits);
frame();
assert.equal(blits,before.blits+1);
assert.equal(basePasses,before.basePasses);
assert.equal(reads,before.reads);
assert.equal(measures,1);
assert(Math.abs(parseFloat(element('pointer').style.left)-(256+48)/5.12)<.01);
assert.equal(district.style.left,pin.style.left);
assert(Math.abs(map.current().lat-startingLatitude)<1e-8);
canvas.pointermove({pointerId:1,clientX:130,clientY:0});frame();
assert.equal(reads,before.reads);
assert.equal(basePasses,before.basePasses+1);
canvas.onlostpointercapture();
for(let i=0;i<2;i++){
 canvas.wheel({deltaY:-100,preventDefault(){}});
 frame();
 assert.equal(reads,before.reads);
 assert.equal(basePasses,before.basePasses+1);
}
assert.equal(map.current().zoom,16);
await new Promise(resolve=>setTimeout(resolve,145));
assert.equal(reads,before.reads+1);
assert.equal(basePasses,before.basePasses+2);
map.reset();
assert.equal(district.style.top,pin.style.top);
assert.equal(district.style.left,pin.style.left);
map.setLayout('ring');
assert.equal(district.hidden,true);
assert(Math.abs(parseFloat(pin.style.top)-50)<.01);
map.setLayout('terminal');
assert.equal(district.hidden,false);
assert.equal(district.style.top,pin.style.top);
assert(Math.abs(map.current().lat-startingLatitude)<1e-8);
assert.equal(remote,0);
console.log('48 drag events: 1 frame, 1 blit, no vector redraw or selection pass. Wheel batch and cache refresh OK');
assert(await map.select(point));
assert.equal(locations.at(-1).lat,point.lat);
assert(remote>=2);
assert.equal(map.name(),'当前位置');
assert.equal(map.current().lat,test.lat);
element('zoom-in').onclick();
assert.equal(map.current().zoom,15.5);
map.setLayout('ring');
assert.equal(map.current().zoom,15.5);
map.setLayout('terminal');
map.reset();
assert.equal(map.current().zoom,15);
fail=true;
assert.equal(await map.select({lat:42,lon:-71,name:'test'}),false);
assert.equal(locations.at(-1).lat,point.lat);
assert.equal(map.name(),'当前位置');
assert.equal(map.current().lat,test.lat);
assert(messages.length);
assert(await map.offline());
assert.equal(locations.at(-1),null);
assert.equal(map.name(),'上海 · 外滩');
console.log('4 real local tiles decoded. Simulated map switch, zoom, failure rollback and offline recovery OK');
