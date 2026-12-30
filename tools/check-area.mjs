import assert from 'node:assert/strict';
import {grid,selectBlocks} from '../site/area.js';

const {size,cell,half,water}=grid;
function trace(sample){
 const cost=new Uint8Array(size*size);
 for(let i=0;i<cost.length;i++)cost[i]=sample(i%size-half,Math.floor(i/size)-half);
 return selectBlocks(cost);
}
const east=polygon=>Math.max(...polygon.map(([x])=>x));
const west=polygon=>Math.min(...polygon.map(([x])=>x));
const open=trace(()=>0);
assert(open.length>=4&&open.length<30);
assert(east(open)>100&&east(open)<half*cell);
assert.deepEqual(trace(()=>water),[]);
const coast=trace(x=>x>=18?water:0);
assert(east(coast)<=18*cell&&east(coast)>15*cell);
assert(west(coast)<-100);
const opposite=trace(x=>x<=-18?water:0);
assert(west(opposite)>=-18*cell&&east(opposite)>100);
const stream=trace(x=>x===18?water:0);
assert(east(stream)<=18*cell);
const obstacle=trace((x,y)=>Math.abs(x)<6&&y<-10&&y>-20?water:0);
assert(east(obstacle)>85&&west(obstacle)<-85);
const extent=cost=>east(trace(x=>x>=26&&x<30?cost:0));
assert(extent(150)<extent(77)&&extent(77)<extent(32)&&extent(32)<east(open));
assert(east(trace(x=>Math.abs(x)<3?150:0))>95);
const urban=trace((x,y)=>x%28===13||y%25===11?77:0);
assert.notDeepEqual(urban,open);
assert(urban.length>=4&&urban.length<90);
console.log('District boundaries: sparse land, both shores, water, holes and road hierarchy OK');
