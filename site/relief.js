// The tile schema groups unrelated footprints with equal heights in a
// single feature. Positive rings are separate exteriors in y-down tile space.
// A negative ring belongs to the preceding exterior (a courtyard).
export function buildingParts(parts,geometry,props,unit){
 if([true,1,'1','true'].includes(props.hide_3d))return;
 const top=Number(props.render_height??props.height);
 const base=Math.max(0,Number(props.render_min_height??props.min_height??0));
 if(!Number.isFinite(top)||!(top>base))return;
 let part=null;
 for(const ring of geometry){
  const size=ring.length-1;
  if(size<3)continue;
  let signed=0,x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
  const points=new Float32Array(2*size);
  for(let i=0;i<size;i++){
   const a=ring[i],b=ring[i+1];
   signed+=a.x*b.y-b.x*a.y;
   const x=points[2*i]=a.x*unit,y=points[2*i+1]=a.y*unit;
   x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
  }
  if(signed>0){
   part={top,base,x0,x1,y0,y1,rings:[points]};
   parts.push(part);
  }else if(signed<0&&part)part.rings.push(points);
 }
}

// Oblique projection, in the same 512-unit map space as the selected area.
// Preserve relative heights at street scale. Roll off the tallest landmarks
// smoothly so towers at high zoom cannot cover the entire instrument.
export function elevation(meters,pixelsPerMeter){
 const h=meters*pixelsPerMeter;
 return 46*Math.tanh((h*.49+2.35*(1-Math.exp(-h/2.7)))/46);
}

function inside(x,y,boundary){
 let hit=false;
 for(let i=0,j=boundary.length-1;i<boundary.length;j=i++){
  const [x1,y1]=boundary[j],[x2,y2]=boundary[i];
  if((y1>y)!==(y2>y)&&x<(x2-x1)*(y-y1)/(y2-y1)+x1)hit=!hit;
 }
 return hit;
}

function polygon(points){
 const path=new Path2D();
 path.moveTo(...points[0]);
 for(let i=1;i<points.length;i++)path.lineTo(...points[i]);
 path.closePath();
 return path;
}

// Store the edge vectors alongside the roofs. The ground is fixed and only
// the extrusion vector changes when the user's viewing angle changes.
export function projectBuildings(tiles,boundary,ppm){
 const blocks=[],seen=new Set();
 const xs=boundary.map(p=>p[0]),ys=boundary.map(p=>p[1]);
 const left=Math.min(...xs),right=Math.max(...xs),north=Math.min(...ys),south=Math.max(...ys);
 for(const {buildings,s,px,py} of tiles){
  for(const part of buildings){
   const {x0,x1,y0,y1,top,base}=part;
   const x=(x0+x1)*.5,y=(y0+y1)*.5;
   // Assign buffered duplicates to the tile containing the footprint centre.
   if(x<0||x>=512||y<0||y>=512)continue;
   const cx=x*s+px,cy=y*s+py;
   if(cx<left||cx>right||cy<north||cy>south||!inside(cx,cy,boundary))continue;
   const width=(x1-x0)*s,depth=(y1-y0)*s;
   if(width*depth<2||width+depth>305)continue;
   const key=[cx,cy,width,depth,top,base].map(v=>Math.round(v*16)).join('/');
   if(seen.has(key))continue;
   seen.add(key);
   const roof=new Path2D(),edges=[];
   for(const ring of part.rings){
    let ax=ring[ring.length-2]*s+px,ay=ring[ring.length-1]*s+py;
    roof.moveTo(ax,ay);
    for(let i=0;i<ring.length;i+=2){
     const bx=ring[i]*s+px,by=ring[i+1]*s+py;
     roof.lineTo(bx,by);
     const dx=bx-ax,dy=by-ay,length=Math.hypot(dx,dy);
     if(length>.02)edges.push({ax,ay,bx,by,dx,dy,length});
     ax=bx;ay=by;
    }
    roof.closePath();
   }
   const high=elevation(top,ppm),low=elevation(base,ppm);
   blocks.push({roof,edges,high,low,cx,cy});
  }
 }
 return blocks.sort((a,b)=>a.cy-b.cy+(a.cx-b.cx)*.14||a.high-b.high);
}

function surface(layer){
 const ctx=layer.getContext('2d'),u=layer.width/512;
 ctx.setTransform(u,0,0,u,layer.width/2,layer.height/2);
 ctx.clearRect(-256,-256,512,512);
 ctx.lineJoin='round';
 return ctx;
}

function quad(ctx,x1,y1,x2,y2,x3,y3,x4,y4,paint){
 ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);
 ctx.lineTo(x3,y3);ctx.lineTo(x4,y4);ctx.closePath();
 ctx.fillStyle=paint;ctx.fill();
}

// Engrave roofs and the ground with the same 5:8 diagonal and 4.2-unit pitch.
// Tile at high resolution and scroll the hatch with the map, not each roof.
function enamel(ctx){
 const tile=globalThis.OffscreenCanvas?new OffscreenCanvas(32,20):document.createElement('canvas');
 tile.width=32;tile.height=20;
 const brush=tile.getContext('2d');
 brush.fillStyle='#7d6923be';brush.fillRect(0,0,32,20);
 brush.beginPath();
 for(let y=-20;y<22;y+=10){
  brush.moveTo(0,y);brush.lineTo(32,y+20);
 }
 brush.strokeStyle='#f1d8526b';brush.lineWidth=3.85;brush.stroke();
 return ctx.createPattern(tile,'repeat');
}

function paintFloor(layer,tiles,boundary,blocks){
 const ctx=surface(layer),field=polygon(boundary);
 ctx.save();
 const exterior=new Path2D();
 exterior.rect(-300,-300,600,600);exterior.addPath(field);
 ctx.clip(exterior,'evenodd');
 // Two fine registration lines are suspended just below the solid front edge.
 const rim=(dx,dy,color,width)=>{
  ctx.save();ctx.translate(dx,dy);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke(field);ctx.restore();
 };
 ctx.save();ctx.translate(.75,11);
 ctx.shadowColor='#070809c7';ctx.shadowBlur=layer.width/62;ctx.shadowOffsetY=layer.width/132;
 ctx.fillStyle='#1414197a';ctx.fill(field);ctx.restore();
 rim(.96,11.5,'#e6ce56b9',.46);
 rim(.85,9.2,'#15141aff',1.7);
 rim(.85,9.2,'#fffdec',.72);
 for(let i=0;i<boundary.length;i++){
  const [a,b]=boundary[i],[c,d]=boundary[(i+1)%boundary.length];
  if((c-a)*8-(d-b)*.7>=0)continue;
  const shade=(d-b)/Math.hypot(c-a,d-b);
  quad(ctx,a,b,c,d,c+.7,d+8,a+.7,b+8,shade>.53?'#998735':shade<-.5?'#f5e374':'#d6bf50');
 }
 rim(.7,8,'#e8d96a',.38);
 ctx.restore();

 ctx.save();ctx.clip(field);
 const ground=ctx.createLinearGradient(-96,-138,62,122);
 ground.addColorStop(0,'#8e761c8a');ground.addColorStop(.45,'#ab92269b');ground.addColorStop(1,'#92781887');
 ctx.fillStyle=ground;ctx.fill(field);
 ctx.strokeStyle='#f4d95c5a';ctx.lineWidth=1.4;ctx.beginPath();
 for(let k=-360;k<360;k+=4.2){ctx.moveTo(-200,k-125);ctx.lineTo(200,k+125)}
 ctx.stroke();
 for(const {shapes,s,px,py} of tiles){
  ctx.save();ctx.translate(px,py);ctx.scale(s,s);
  ctx.beginPath();ctx.rect(0,0,512,512);ctx.clip();
  if(shapes.building){ctx.strokeStyle='#ffec9585';ctx.lineWidth=.53/s;ctx.stroke(shapes.building)}
  for(let k=1;k<=4;k++)if(shapes[k]){
   ctx.strokeStyle='#7c662a8c';ctx.lineWidth=(5.5-.86*k)/s;ctx.stroke(shapes[k]);
   ctx.strokeStyle='#fff17fa6';ctx.lineWidth=(3.6-.69*k)/s;ctx.stroke(shapes[k]);
  }
  ctx.restore();
 }

 // Cast a compound shadow onto the floor, underneath the translucent relief.
 const shadows=new Path2D();
 for(const {edges,high} of blocks){
  const x=high*.48,y=high*.3;
  for(const e of edges){
   if(e.dx*y-e.dy*x>=0)continue;
   shadows.moveTo(e.ax,e.ay);shadows.lineTo(e.ax+x,e.ay+y);
   shadows.lineTo(e.bx+x,e.by+y);shadows.lineTo(e.bx,e.by);shadows.closePath();
  }
 }
 ctx.fillStyle='#221d1187';ctx.fill(shadows);
 ctx.restore();
 ctx.strokeStyle='#ffea78ca';ctx.lineWidth=.74;ctx.stroke(field);
}

function paintBuildings(layer,blocks,hatch,vx,vy){
 const ctx=surface(layer);
 const walls=['#887430cb','#a89333c9','#c2ab43d9','#dcc553e8','#f3de6fe6'];
 for(const {roof,edges,high,low} of blocks){
  const tx=vx*high,ty=vy*high,bx=vx*low,by=vy*low;
  // Cull back faces using ring orientation, including inner courts.
  for(const e of edges){
   if(e.dx*vy-e.dy*vx<=0)continue;
   const ax=e.ax+tx,ay=e.ay+ty;
   const lit=(-.81*e.dy-.58*e.dx)/e.length;
   const shade=Math.min(4,Math.floor((lit+1)*2.5));
   quad(ctx,ax,ay,e.bx+tx,e.by+ty,e.bx+bx,e.by+by,e.ax+bx,e.ay+by,walls[shade]);
   if(high-low<2||e.length<1.35)continue;
   ctx.strokeStyle='#fff5ac86';ctx.lineWidth=.42;
   ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(e.ax+bx,e.ay+by);ctx.stroke();
   if(e.length<5)continue;
   ctx.strokeStyle='#5b511e99';ctx.lineWidth=.46;
   ctx.beginPath();ctx.moveTo(e.ax+bx,e.ay+by);ctx.lineTo(e.bx+bx,e.by+by);ctx.stroke();
  }
  ctx.save();ctx.translate(tx,ty);
  hatch.setTransform(new DOMMatrix([.42,0,0,.42,-tx,-ty]));
  ctx.fillStyle=hatch;ctx.fill(roof,'evenodd');
  ctx.strokeStyle='#fae987b5';ctx.lineWidth=.55;ctx.stroke(roof);
  ctx.restore();
 }
}

export function createRelief(floor,layer){
 let blocks=[],sx=0,sy=0,hatch;
 function draw(){
  hatch??=enamel(layer.getContext('2d'));
  paintBuildings(layer,blocks,hatch,-.09-sx*.2,-1-sy*.15);
 }
 function set(tiles,boundary,ppm){
  blocks=boundary?projectBuildings(tiles,boundary,ppm):[];
  if(!boundary)return;
  paintFloor(floor,tiles,boundary,blocks);
  draw();
 }
 function tilt(x,y){
  // Avoid rerasterizing the building canvas for subpixel camera drift.
  const change=Math.max(Math.abs(sx-x),Math.abs(sy-y));
  if(!blocks.length||!change||(change<.036&&(x||y)))return;
  sx=x;sy=y;
  draw();
 }
 return {set,tilt};
}
