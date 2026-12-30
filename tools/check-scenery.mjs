import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {cover,landscape} from '../site/scenery.js';
import {scenes} from '../site/wallpaper.js';

function jpegSize(bytes){
 assert.equal(bytes.readUInt16BE(),0xffd8);
 for(let i=2;i<bytes.length-9;){
  assert.equal(bytes[i],255);
  if([0xc0,0xc1,0xc2].includes(bytes[i+1]))return [bytes.readUInt16BE(i+7),bytes.readUInt16BE(i+5)];
  i+=bytes.readUInt16BE(i+2)+2;
 }
 throw Error('Missing image dimensions');
}

const root=new URL('../site/assets/official/',import.meta.url);
const sources=await readFile(new URL('SOURCES.txt',root),'utf8');
for(const [id,,file] of scenes){
 const name=file+'.jpg';
 const size=jpegSize(await readFile(new URL(name,root)));
 assert.deepEqual(size,id==='wuling'?[2560,1440]:[3840,2160]);
 assert(sources.includes(name+'  https://'));
}
for(const [w,h,focus] of [[2560,1440,.5],[3440,1440,.5],[768,1024,.58],[390,844,.48]]){
 const {scale,x,y}=cover(w,h,focus);
 assert(x<=.001&&y<=.001&&1600*scale+x>=w-.001&&900*scale+y>=h-.001);
 assert(Math.abs(1600*scale*focus+x-w*focus)<.001);
}

// Model the frame scheduler without needing a GPU or a physical pointer.
const noop=()=>{};
const fakeGradient=()=>({addColorStop:noop});
const reduced=Object.assign(new EventTarget(),{matches:false});
const pointer=Object.assign(new EventTarget(),{matches:true});
let log=[],pending=0,frame;
function element(){
 const ctx=new Proxy({createLinearGradient:fakeGradient,createRadialGradient:fakeGradient,
  drawImage(src,...args){assert(args.every(Number.isFinite));log.push(args)}
 },{get:(obj,key)=>obj[key]??noop});
 return Object.assign(new EventTarget(),{dataset:{},style:{},children:[],append(...kids){this.children.push(...kids)},getContext:()=>ctx});
}
const doc=Object.assign(new EventTarget(),{hidden:false,documentElement:element(),body:{classList:{contains:()=>false}},createElement:element});
const env={document:doc,window:new EventTarget(),innerWidth:2560,innerHeight:1440,devicePixelRatio:1,
 matchMedia:s=>s.includes('reduce')?reduced:pointer,getComputedStyle:()=>({getPropertyValue:()=>'50%'}),
 Path2D:class{},MutationObserver:class{observe(){}disconnect(){}},
 requestAnimationFrame:cb=>{frame=cb;return ++pending},cancelAnimationFrame:()=>{frame=null}
};
const saved=new Map(Object.keys(env).map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
try{
 Object.assign(globalThis,env);
 for(const [id] of scenes){
  const scene=landscape(id,{naturalWidth:2560});
  const world=scene.node.children[0];
  assert.equal(world.children.length,1);
  scene.show(true);
  frame(1000);
  assert.equal(world.children.length,2);
  assert.equal(world.children[1].width,2560);
  assert(log.length>10);
  const first=log;log=[];
  const event=Object.assign(new Event('pointermove'),{pointerType:'mouse',clientX:2480,clientY:1400});
  window.dispatchEvent(event);
  frame(1060);
  assert.notDeepEqual(first,log);
  assert.match(world.style.transform,/translate3d\(-/);
  doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));
  assert.equal(frame,null);
  doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'));frame(2000);
  reduced.matches=true;reduced.dispatchEvent(new Event('change'));
  assert.equal(frame,null);assert(world.children[1].hidden);
  reduced.matches=false;reduced.dispatchEvent(new Event('change'));frame(3000);
  scene.show(false);assert.equal(frame,null);
  scene.dispose();
  doc.dispatchEvent(new Event('visibilitychange'));assert.equal(frame,null);
  log=[];
 }
}finally{
 for(const [key,previous] of saved){
  if(previous)Object.defineProperty(globalThis,key,previous);
  else delete globalThis[key];
 }
}
console.log('4 wallpapers: QHD/4K sources, cover alignment, animation, parallax, pause, reduced motion and cleanup OK');
