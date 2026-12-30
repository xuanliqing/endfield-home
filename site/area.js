// A small local cost raster is enough to trace a polygon. All coordinates are
// relative to the selected point, never to a screen corner or a tile edge.
const half=96,size=half*2+1,mid=half*(size+1),count=size*size;
const water=255,limit=640,cell=2;
const dirs=[1,size,-1,-size];
const step=[...dirs,1+size,size-1,-1-size,1-size];

// Roads have a crossing cost. Water and gaps in the downloaded tiles are
// impassable. The initial street at the pin is free to exit on either side.
function reachable(cost){
 const distance=new Uint16Array(count).fill(65535);
 const bins=Array.from({length:limit+1},()=>[]);
 const mask=new Uint8Array(count);
 bins[0].push(mid);
 distance[mid]=0;
 for(let d=0;d<=limit;d++){
  for(const i of bins[d]){
   if(distance[i]!==d)continue;
   mask[i]=1;
   for(let j=0;j<8;j++){
    const n=i+step[j];
    if(cost[n]===water||distance[n]<=d)continue;
    if(j>=4&&(cost[i+dirs[j-4]]===water||cost[i+dirs[(j-3)%4]]===water))continue;
    const value=d+(j<4?10:14)+Math.max(0,cost[n]-cost[i]);
    if(value<=limit&&value<distance[n]){
     distance[n]=value;
     bins[value].push(n);
    }
   }
  }
 }
 return mask;
}

// Complete compact blocks cut by the range limit. Leave an open landscape
// alone, so a single gap in the road network cannot fill the entire map.
function alignBlocks(cost,mask){
 const seen=new Uint8Array(count),queue=new Int32Array(count);
 for(let start=0;start<count;start++){
  if(cost[start]||seen[start])continue;
  let inside=0,open=false,tail=1;
  queue[0]=start;seen[start]=1;
  for(let head=0;head<tail;head++){
   const i=queue[head];
   inside+=mask[i];
   if(i<size||i>=count-size||i%size===0||i%size===size-1){open=true;continue}
   for(const off of dirs){
    const n=i+off;
    if(!seen[n]&&!cost[n]){seen[n]=1;queue[tail++]=n}
   }
  }
  if(open||!inside||inside===tail||tail>4200)continue;
  const fill=inside>=tail*.45;
  for(let j=0;j<tail;j++){
   const i=queue[j];
   if(fill||Math.abs(i%size-half)<6&&Math.abs(Math.floor(i/size)-half)<6)mask[i]=1;
   else mask[i]=0;
  }
 }
 // Close narrow street gaps between adjacent selected blocks. Isolated
 // slivers and dead ends disappear, while waterways never get bridged.
 const copy=mask.slice();
 for(let y=2;y<size-2;y++)for(let x=2;x<size-2;x++){
  const i=y*size+x;
  if(cost[i]===water)continue;
  let sum=0;
  for(let row=i-2*size;row<=i+2*size;row+=size){
   sum+=copy[row-2]+copy[row-1]+copy[row]+copy[row+1]+copy[row+2];
  }
  mask[i]=Number(sum>=11||i===mid);
 }
}

// Walk the outside of the connected selection. Keep land on the right
// and follow the right-hand turn at ambiguous diagonal contacts.
function outline(mask){
 // Start on the northernmost outer edge, even when an unselected
 // courtyard or island lies directly north of the marker.
 const queue=new Int32Array(count);
 let first=mid,tail=1;
 queue[0]=mid;mask[mid]=2;
 for(let head=0;head<tail;head++){
  const i=queue[head];
  if(i<first)first=i;
  for(const off of dirs){
   const n=i+off;
   if(mask[n]===1){mask[n]=2;queue[tail++]=n}
  }
 }
 let x=first%size,y=Math.floor(first/size),dir=0;
 const points=[],dx=[1,0,-1,0],dy=[0,1,0,-1];
 const right=[0,-1,-size-1,-size];
 for(let n=0;n<4*count;n++){
  points.push([(x-half-.5)*cell,(y-half-.5)*cell]);
  x+=dx[dir];y+=dy[dir];
  const p=y*size+x;
  if(mask[p+right[dir]]!==2)dir=(dir+1)%4;
  else if(mask[p+right[(dir+3)%4]]===2)dir=(dir+3)%4;
  if(p===first&&dir===0)break;
 }
 return points;
}

// Reduce pixel stairs to straight edges without smoothing away intersections.
function simplify(points,a,b,out){
 const [x,y]=points[a],dx=points[b][0]-x,dy=points[b][1]-y;
 let max=3.2*Math.hypot(dx,dy),at=0;
 for(let i=a+1;i<b;i++){
  const d=Math.abs((points[i][0]-x)*dy-(points[i][1]-y)*dx);
  if(d>max){max=d;at=i}
 }
 if(at){simplify(points,a,at,out);simplify(points,at,b,out)}
 else out.push(points[a]);
}

export function selectBlocks(cost){
 if(cost[mid]===water)return [];
 const mask=reachable(cost);
 alignBlocks(cost,mask);
 const ring=outline(mask),out=[];
 if(ring.length<12)return [];
 const split=ring.length>>1;
 ring.push(ring[0]);
 simplify(ring,0,split,out);simplify(ring,split,ring.length-1,out);
 return out;
}

export const grid={size,cell,half,water};
export function areaPath(tiles){
 if(!tiles.length)return null;
 const raster=globalThis.OffscreenCanvas?new OffscreenCanvas(size,size):document.createElement?.('canvas');
 if(!raster)return null;
 if(raster.width!==size||raster.height!==size){raster.width=raster.height=size}
 const ctx=raster.getContext('2d',{willReadFrequently:true});
 ctx.fillStyle='#00ff00';ctx.fillRect(0,0,size,size);
 for(const {shapes,s,px,py} of tiles){
  ctx.save();
  ctx.translate(size/2+px/cell,size/2+py/cell);
  ctx.scale(s/cell,s/cell);
  ctx.beginPath();ctx.rect(-.25,-.25,512.5,512.5);ctx.clip();
  ctx.fillStyle='#000';ctx.fillRect(-1,-1,514,514);
  ctx.lineCap='round';ctx.lineJoin='round';
  for(const [key,weight,width] of [['lane',32,3],['street',77,4],['artery',150,5]]){
   if(!shapes[key])continue;
   ctx.strokeStyle='rgb('+weight+',0,0)';ctx.lineWidth=width/s;ctx.stroke(shapes[key]);
  }
  ctx.strokeStyle=ctx.fillStyle='#00ff00';
  if(shapes.stream){ctx.lineWidth=3/s;ctx.stroke(shapes.stream)}
  if(shapes.water)ctx.fill(shapes.water);
  ctx.restore();
 }
 const rgba=ctx.getImageData(0,0,size,size).data,cost=new Uint8Array(count);
 for(let i=0;i<count;i++){
  const red=rgba[i*4];
  cost[i]=rgba[i*4+1]>100?water:red<13?0:red<49?32:red<108?77:150;
 }
 const boundary=selectBlocks(cost);
 if(boundary.length<3)return null;
 const path=new Path2D();
 path.moveTo(...boundary[0]);
 for(let i=1;i<boundary.length;i++)path.lineTo(...boundary[i]);
 path.closePath();
 return path;
}
