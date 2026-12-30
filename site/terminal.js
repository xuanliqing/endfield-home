import {icon,keyIcon} from './icons.js';
const controls=[['sites','网站收藏','crew'],['todos','今日待办','agenda'],['reading','稍后阅读','probe'],['notes','随手便签','supply']];
// Keep the original saved slot numbers, but list links in their on-screen order.
const bankSlots=[0,1,2,3,6,5,8,7,9];
export function siteOrder(layout,count){
 const slots=Array.from({length:count},(_,i)=>i);
 return layout==='terminal'?[4,...bankSlots,...slots.slice(10)]:slots;
}
const gallery=[
 ['跨越边境，直至前线','frontier.jpg','https://endfield.hypergryph.com/',28],
 ['终末地工业 · 干员群像','operators.jpg','https://endfield.hypergryph.com/operator',38],
 ['塔卫二 · 集成工业','industry.jpg','https://www.playstation.com/en-us/games/arknights-endfield/',43],
 ['武陵 · 山水之间','wuling.jpg','https://blog.playstation.com/2026/01/16/arknights-endfield-hits-ps5-on-january-22-new-action-rpg-gameplay-details-revealed/',42]
];
const id=name=>document.getElementById(name);
const asset=name=>'assets/official/'+name;
const button=(cmd,pic,label,cls='')=>'<button class="'+cls+'" data-go="'+cmd+'" title="'+label+'" aria-label="'+label+'">'+icon(pic)+'</button>';
function frame(d){
 const major=d!==rect;
 const path=(cls,paint,shift='')=>'<path class="'+cls+'" d="'+d+'" '+paint+' transform="'+shift+'"/>';
 const face='translate(1.85 2.7) scale(.963 .946)';
 return '<svg viewBox="0 0 100 100" class="plate" preserveAspectRatio="none" aria-hidden="true">'+
  path('echo','fill="#ebece9" fill-opacity=".16" stroke="#f9f8ef" stroke-opacity=".49" stroke-width="1"')+
  path('base','fill="#363638" fill-opacity=".7" stroke="#141319" stroke-opacity=".8" stroke-width="1.4"','translate(.2 1.35)')+
  path('lip','fill="#48484a" stroke="url(#rim)" stroke-width="1.3"')+
  path('face','fill="url(#pearl)" stroke="#393839" stroke-width=".78"',face)+
  path('grain','fill="url(#brush)" opacity=".42"',face)+
  path('inlay','fill="none" stroke="#fffdf3" stroke-opacity=".62" stroke-width=".72"','translate(2.39 3.42) scale(.9522 .9316)')+
  path('bead','fill="none" stroke="#444246" stroke-opacity=".41" stroke-width="'+(major?'.37':'.57')+'"','translate(3.85 5.91) scale(.923 .8818)')+
  (major?Array.from({length:6},(_,n)=>'<path d="M'+(48+n*3.4)+' 6.9 Q63 '+(45-3*n)+' '+(d===leftShapes[0]?79:85)+' '+(53-5*n)+'" stroke="#363438" fill="none" opacity=".1" stroke-width=".36"/>').join(''):'')+
  path('shine','fill="url(#shine)"',face)+
  path('focus-rim','fill="none" stroke="#ffe82d" stroke-width="2.2"','translate(1.4 2.1) scale(.972 .958)')+'</svg>';
}
const leftShapes=[
 'M26 3Q27 1 30 1H95Q100 1 97 8Q83 50 74 94Q73 98 69 98H5Q0 98 3 90Z',
 'M14 3Q15 1 18 1H96Q100 1 98 9Q88 55 86 91Q86 98 82 98H4Q1 98 2 91Q4 42 14 3Z',
 'M6 2H87Q91 2 91 8Q90 48 98 92Q99 98 94 98H6Q2 98 2 92Q0 52 2 10Q2 2 6 2Z',
 'M5 2H78Q82 2 83 7Q89 48 98 88Q100 97 96 97H16Q12 97 11 92Q4 53 1 10Q1 2 5 2Z'
];
const rect='M6 2H94Q99 2 99 9V91Q99 98 94 98H6Q1 98 1 91V9Q1 2 6 2Z';
const stack=[
 [7.92,8.42,17.8,8.08,-1.8],[4.95,16.63,15.75,8.76,-1.8],[3.65,25.61,14.55,9.53,-2.1],[4.31,35.44,16.3,7.73,-2.8]
];
// Screen-space stations along the convex right-hand rail, including its two ends.
const right=[
 [80.05,11.9,6.98,5.94,-15],[87.12,11.62,7.03,5.94,-17],
 [82.79,18.14,7.15,6.22,-9],[90.06,17.85,7.17,6.22,-11],
 [83.32,24.73,7.32,6.52,-2],[90.76,24.43,7.28,6.52,-3],
 [81.82,31.72,7.36,6.58,6],[89.35,31.41,7.39,6.58,5],
 [78.77,39.31,7.45,6.84,11],[86.37,38.98,7.45,6.84,12],
 [74.52,47.63,7.54,6.92,16],[82.26,47.3,7.58,6.92,17]
];
export function bankPoint(row,column){
 if(row<0)return [75+column*7,5.75-column*.3,6.8,5.5,-22];
 if(row>5)return [69+column*8,56-column*.34,7.6,7,21];
 return right[row*2+column];
}
let refreshBank;
function setupBank(){
 const bank=id('bank'),up=id('bank-up'),down=id('bank-down');
 const wide=matchMedia('(min-width:761px) and (min-aspect-ratio:6/5)');
 const reduced=matchMedia('(prefers-reduced-motion:reduce)');
 let first=0,limit=0,delta=0,last=0;
 function place(next,animate=false){
  const keys=Array.from(bank.children);
  limit=wide.matches?Math.max(0,Math.ceil(keys.length/2)-5):0;
  next=Math.max(0,Math.min(next,limit));
  if(animate&&first===next)return;
  up.setAttribute('aria-disabled',next===0);
  down.setAttribute('aria-disabled',next===limit);
  keys.forEach((key,index)=>{
   const row=Math.floor(index/2),slot=row-next,col=index%2;
   const [x,y,w,h,s]=bankPoint(slot,col);
   key.style.cssText='--x:'+x+'rem;--y:'+y+'rem;--w:'+w+'rem;--h:'+h+'rem;--slant:'+s+'deg';
   key.dataset.row=slot;
   key.hidden=wide.matches?slot< -1||slot>5:index>=12;
   key.inert=wide.matches&&(slot<0||slot>=5);
   const prior=key.shift?.effect.getComputedTiming().progress;
   key.shift?.cancel();
   if(!animate||key.hidden||reduced.matches||document.body.classList.contains('still'))return;
   // Lay out once, then interpolate the old station into the new one on
   // the compositor. The edge mask hides both the entry and exit positions.
   const old=bankPoint(row-first,col);
   const from=prior==null?old:old.map((v,k)=>key.from[k]+(v-key.from[k])*prior);
   const [a,b,c,d,e]=key.from=from;
   key.shift=key.animate([
    {transform:'translate('+(a-x)+'rem,'+(b-y)+'rem) rotate(-2.45deg) skewX('+(-e)+'deg) scale('+c/w+','+d/h+')'},
    {transform:'translate(0rem,0rem) rotate(-2.45deg) skewX('+(-s)+'deg) scale(1,1)'}
   ],{duration:215,easing:'cubic-bezier(.19,.67,.22,1)'});
  });
  first=next;
 }
 refreshBank=()=>place(first);
 wide.addEventListener('change',refreshBank);
 up.onclick=()=>place(first-1,true);
 down.onclick=()=>place(first+1,true);
 bank.addEventListener('wheel',e=>{
  if(!wide.matches||e.ctrlKey||!e.deltaY)return;
  e.preventDefault();
  if(e.timeStamp-last>160||Math.sign(delta)!==Math.sign(e.deltaY))delta=0;
  last=e.timeStamp;delta+=e.deltaY*(e.deltaMode?32:1);
  if(Math.abs(delta)<48)return;
  place(first+Math.sign(delta),true);delta=0;
 },{passive:false});
 bank.addEventListener('keydown',e=>{
  const dir={ArrowDown:1,ArrowUp:-1,PageUp:-5,PageDown:5}[e.key];
  if(!wide.matches||!dir)return;
  const index=Array.from(bank.children).indexOf(e.target.closest('.minor-key'));
  const target=bank.children[index+2*dir];
  if(!target)return;
  e.preventDefault();
  if(target.inert||target.hidden)place(first+dir,true);
  target.querySelector('.key').focus({preventScroll:true});
 });
}
const at=([x,y,w,h,s])=>'style="--x:'+x+'rem;--y:'+y+'rem;--w:'+w+'rem;--h:'+h+'rem;--slant:'+s+'deg;"';
function rings(){
 return '<svg class="shell" viewBox="0 0 1000 562.5" aria-hidden="true" fill="none">'+
  '<defs>'+
  '<pattern id="brush" width="2.5" height="3" patternUnits="userSpaceOnUse"><path d="M0 .4H2.5" stroke="#fff" opacity=".13" stroke-width=".45"/><path d="M0 2.15H2.5" stroke="#292827" opacity=".1" stroke-width=".34"/></pattern>'+
  '<linearGradient id="shine" x1="0" y1=".15" x2="1" y2=".48"><stop stop-color="white" stop-opacity="0"/><stop offset=".4" stop-color="#fffad7" stop-opacity=".82"/><stop offset="1" stop-color="white" stop-opacity="0"/></linearGradient>'+
  '<linearGradient id="rim"><stop stop-color="#faf9f1" stop-opacity=".55"/><stop offset=".64" stop-color="#999996" stop-opacity=".28"/><stop offset="1" stop-color="#dfdfd8" stop-opacity=".76"/></linearGradient>'+
  '<radialGradient id="pearl" cx=".47" cy=".49" r=".74"><stop stop-color="#e6e4e0"/><stop offset=".44" stop-color="#d6d5d3"/><stop offset=".72" stop-color="#c9c8c7"/><stop offset=".94" stop-color="#a5a5a4"/><stop offset="1" stop-color="#99999a"/></radialGradient>'+
  '<linearGradient id="case" x1=".06" y1=".04" x2=".91" y2=".78"><stop stop-color="#39383a"/><stop offset=".34" stop-color="#090a0c"/><stop offset="1" stop-color="#1b1816"/></linearGradient>'+
  '<radialGradient id="rimLight"><stop offset=".764" stop-color="#030303" stop-opacity="0"/><stop offset=".822" stop-color="#0c0a0a" stop-opacity=".8"/><stop offset=".915" stop-color="#191819" stop-opacity=".43"/><stop offset=".918" stop-color="#0d0c0c" stop-opacity=".82"/><stop offset="1" stop-color="#090909" stop-opacity=".56"/></radialGradient>'+
  '<linearGradient id="brass" x1=".12" y1=".05" x2=".25" y2="1"><stop stop-color="#e2c538" stop-opacity=".61"/><stop offset="1" stop-color="#a37b11" stop-opacity=".89"/></linearGradient>'+
  '<pattern id="points" width="44" height="44" patternUnits="userSpaceOnUse"><path d="M21 20h3v3h-3Z" fill="#fefff9" opacity=".18"/></pattern>'+
  '</defs><g transform="translate(508 278)">'+
  '<g class="horizon" stroke="#fffce9" stroke-width=".75">'+
  '<circle r="345" opacity=".08"/><circle r="443" opacity=".16"/><circle r="489" opacity=".11"/>'+
  '<path d="M-563 129L-176 -337M218 -314L537 84M-538 -96L-260 314M241 14L540 262" opacity=".08" stroke-width="1.8"/>'+
  '<g stroke="#edcf54" opacity=".57"><circle cx="-455" cy="-12" r="3"/><circle cx="454" cy="193" r="4"/><circle cx="288" cy="-108" r="2"/></g>'+
  [[-285,-271],[-67,-220],[-233,92],[265,85],[332,261],[419,116],[356,-114],[-353,204]].map(([x,y])=>'<path d="M-8 0H-2M2 0H8M0 -7V-2M0 2V7" transform="translate('+x+' '+y+') skewX(19)" opacity=".82"/>').join('')+'</g>'+
  '<g class="casing"><circle r="324" fill="url(#rimLight)"/><circle r="275" stroke="url(#case)" stroke-width="19" opacity=".68"/>'+
  '<circle r="263" stroke="#060505" stroke-opacity=".83" stroke-width="6"/><circle r="267" stroke="#edb339" stroke-width=".78" opacity=".74"/>'+
  '<g class="arc-pair" stroke="#e1e1dc" stroke-width="5.25" stroke-dasharray="93 15 140 13 81 1500" opacity=".93"><circle r="281" transform="rotate(-35)"/><circle r="281" transform="rotate(145)"/></g>'+
  '<g class="indicators" stroke="#ffd231" stroke-width="1.22">'+[-99,-44,19,143].map(a=>'<path d="M-14 -272H14L0 -250Z" transform="rotate('+(90+a)+')"/>').join('')+'</g></g>'+
  '<g class="couplers">'+[0,2.25,4.5,6.75].map(n=>'<path d="M-313 -157 C-254 -164 -278 -142 -236 -142 M-338 -71 C-304 -82 -285 -58 -270 -66 M-349 22 C-316 10 -310 29 -281 24 M-339 118 C-309 101 -276 125 -247 119" transform="translate(0 '+n+')" stroke="#fcfcfd" stroke-width=".77" opacity=".58"/>').join('')+
  [0,3.5,7,10.5].map(n=>'<path d="M222 -163 C240 -180 244 -198 278 -198" transform="translate('+n+' 0)" stroke="#ffb322" stroke-width="1.32"/>').join('')+'</g></g></svg>'+
  '<svg class="shell flight" viewBox="0 0 1000 562.5" aria-hidden="true" fill="none"><g transform="translate(508 278)"><g class="sight">'+
  '<g class="plane"><g stroke="#fffbed" opacity=".24" stroke-width=".58"><path d="M-601 -455L600 466M-630 25L630 -25M-600 451L600 -454"/><circle r="490" stroke-width="2" stroke-dasharray="289 690 153 918 371 757"/><circle r="416"/></g><circle r="266" fill="url(#points)" stroke="#eeae37"/><circle r="247" stroke="#f8da558c" stroke-width="3" stroke-dasharray="130 646" transform="rotate(-153)"/>'+
  '<circle r="277" stroke="#fff" stroke-opacity=".53" stroke-dasharray="2 24"/><path class="pointers" d="M-13 -263H13L0 -242ZM249 -99l18 11-19 10zM-256 42l-21 10 21 12zM-13 256H13L0 234Z" stroke="#ffdc48" stroke-width="1.8"/></g>'+
  '<g class="upper"><circle r="268" stroke="#0a090ae6" stroke-width="34"/><circle r="280" stroke="#646165" stroke-width="1.1"/><circle r="252" stroke="#e5c995" stroke-opacity=".45" stroke-width="1.2"/><circle r="338" stroke="#fff" opacity=".4"/></g>'+
  '<g class="lower" stroke="#7cc7dd"><circle r="127" stroke-width="7" stroke-dasharray="2 31.25"/><circle r="129" stroke-width="1.1" stroke-dasharray="77 24"/><circle r="67" stroke-width="3.5" stroke-dasharray="113 17 56 25" transform="rotate(-17)"/></g></g></g></svg>';
}
const tray='<svg class="tray" viewBox="0 0 200 80" preserveAspectRatio="none" aria-hidden="true">'+
 '<path d="M3 7H158L169 2L180 8H196V77Q87 78 3 7Z" fill="#2b210d" stroke="#151415" stroke-width="3"/>'+
 '<path d="M3 5H158L169 1L180 6H196V75Q87 76 3 5Z" fill="url(#brass)" stroke="#ffdc22" stroke-width="1.35"/>'+
 '<path d="M82 50H193V72Q134 72 82 50Z" fill="#ffdb20"/><path d="M15 9H157M185 10H192V46" fill="none" stroke="#fff2a8" opacity=".52"/>'+
 '<path d="M181 59h4v4h-4Z M160 59h15v2h-15Z" fill="#342c16"/></svg>';
export function terminal(){
 const el=id('console');
 el.innerHTML=rings()+
  '<nav class="system-tools" aria-label="系统菜单">'+button('settings','settings','终端设置')+'<div id="post"></div>'+button('help','alert','操作指南')+'</nav>'+
  '<div class="wallet"><button data-go="add" title="添加网站" aria-label="添加网站"><i class="hex"></i><span id="pins"></span><i class="round-key">'+icon('plus')+'</i></button><button data-go="quickTask" title="快速添加待办" aria-label="快速添加待办">'+icon('card')+'<span id="short-date"></span><i class="round-key">'+icon('plus')+'</i></button></div>'+
  '<div class="charge"><button data-go="timer" title="专注时长与计时设置" aria-label="专注计时设置">'+icon('charge')+'<b id="session"></b><i class="round-key">'+icon('plus')+'</i></button></div>'+
  '<nav class="port" aria-label="快捷工具">'+controls.map(([cmd,title,pic],i)=>'<button data-go="'+cmd+'" class="hardware h'+i+'" '+at(stack[i])+'>'+frame(leftShapes[i])+'<span class="cap">'+icon(pic)+'<b>'+title+'</b></span></button>').join('')+'</nav>'+
  '<div class="bulletin"><span>BREAKING NEWS <i></i></span><a id="feature" target="_blank" rel="noreferrer"></a><div id="tabs"></div></div>'+
  button('scenery','clear','收起菜单 · Esc','quit')+
  '<button class="bank-step" id="bank-up" aria-label="快捷入口向上滚动" aria-controls="bank"></button>'+
  '<nav class="bank" id="bank" aria-label="快捷入口"></nav>'+
  '<button class="bank-step" id="bank-down" aria-label="快捷入口向下滚动" aria-controls="bank"></button>'+
  '<button class="explore" data-go="labels" aria-label="显示地图地名">'+icon('layer')+'<span id="labels-state"></span><b id="map-zoom"></b></button>'+
  '<button class="day-pill" data-go="finishTask">'+icon('task')+'<b id="finished"></b><span id="todo-state"></span><strong id="dayofweek"></strong></button>'+
  '<div class="dock"><button data-go="spaces" title="管理工作区，按组打开网站">'+tray+icon('network')+'<b>工作区</b></button><button data-go="focus" id="start-focus">'+tray+'<span id="focus-icon"></span><b id="focus-action"></b></button></div>'+
  '<button class="operator-card" data-go="profile" title="编辑头像和称呼"><span class="portrait"></span><span class="details"><b id="person"></b><span><strong id="time-now"></strong><small>本地时间<br><b id="full-date"></b></small></span><i><i id="progress"></i></i></span>'+icon('chevrons')+'</button>'+
  '<button data-go="clean" class="power" title="纯壁纸 · 隐藏时钟和搜索框" aria-label="纯壁纸">'+icon('power')+'</button>'+
  '<button class="trademark" title="切换界面" data-go="layout" aria-label="切换界面"><i></i><small>INDUSTRIES</small></button>';
 setupBank();
 const tabs=id('tabs'),feature=id('feature');
 const posters=gallery.map(([,photo,,focus])=>{
  const image=new Image();
  image.alt='';image.src=asset(photo);image.style.objectPosition='center '+focus+'%';
  feature.append(image);return image;
 });
 tabs.innerHTML=gallery.map(([name],i)=>'<button aria-label="'+name+'" data-page="'+i+'"></button>').join('');
 let selected=0;
 const flip=n=>{
  selected=n;
  const [name,,url]=gallery[n];
  feature.title=name;feature.setAttribute('aria-label',name+' · 终末地游戏介绍');
  feature.href=url;
  feature.classList.toggle('cover',n===0);
  posters.forEach((image,i)=>image.classList.toggle('current',i===n));
  [...tabs.children].forEach((b,i)=>b.setAttribute('aria-pressed',i===n));
 };
 flip(0);
 tabs.addEventListener('click',e=>{const b=e.target.closest('[data-page]');if(b)flip(+b.dataset.page)});
 setInterval(()=>{
  if(!el.offsetWidth||document.hidden||document.body.matches('.scenic,.still,:has(dialog[open])')||el.querySelector('.bulletin:is(:hover,:focus-within)')||matchMedia('(prefers-reduced-motion:reduce)').matches)return;
  flip((selected+1)%gallery.length);
 },9500);
}
export function terminalSites(data,link,edit){
 id('post').innerHTML=link(4);
 id('bank').innerHTML=Array.from({length:data.sites.length+2},(_,j)=>{
  let inner;
  if(j===0)inner='<button class="key" data-go="calendar">'+icon(keyIcon(j))+'<b>日历</b></button>';
  else if(j===1)inner='<button class="key" data-go="history">'+icon(keyIcon(j))+'<b>搜索记录</b></button>';
  else if(j===10)inner='<button class="key" data-go="sound" aria-pressed="'+data.sound+'">'+icon(data.sound?'speaker':'silent')+'<b>音效</b></button>';
  else{
   const i=j>=12?j-2:bankSlots[j<10?j-2:8];
   inner=link(i,'',j>=12?undefined:j)+edit(i);
  }
  return '<div class="hardware minor-key">'+frame(rect)+inner+'</div>';
 }).join('');
 refreshBank();
 id('person').textContent=data.username;
 id('pins').textContent=data.sites.length;
}
export function terminalTime(d,clock){
 id('time-now').textContent=clock;
 const utc=-d.getTimezoneOffset();
 id('time-now').closest('.details').dataset.tz=(utc<0?'−':'+')+Math.floor(Math.abs(utc)/60)+(utc%60?':'+String(Math.abs(utc)%60).padStart(2,'0'):'');
 id('short-date').textContent=[d.getMonth()+1,d.getDate()].join(' / ');
 id('full-date').textContent=[d.getFullYear(),d.getMonth()+1,d.getDate()].join('.');
 id('dayofweek').textContent='周'+'日一二三四五六'[d.getDay()];
 id('progress').style.width=(d.getHours()*60+d.getMinutes())/14.4+'%';
}
export function terminalCount(data){
 const done=data.todos.filter(t=>t.done).length;
 const first=data.todos.find(t=>!t.done);
 const pill=id('console').querySelector('.day-pill');
 pill.disabled=!first;
 pill.title=first?'完成待办 · '+first.text:'';
 if(first)pill.setAttribute('aria-label',pill.title);
 else pill.removeAttribute('aria-label');
 pill.classList.toggle('complete',done>0&&!first);
 id('finished').textContent=data.todos.length?done+' / '+data.todos.length:'';
 id('todo-state').textContent=first?first.text:done?'全部完成':'暂无待办';
 const remaining=data.todos.length-done;
 const tasks=id('console').querySelector('.h1');
 tasks.classList.toggle('pending',remaining>0);
 tasks.title=remaining?'还有 '+remaining+' 项未完成':'今日待办';
 tasks.setAttribute('aria-description',remaining?tasks.title:'没有未完成的待办');
 const unread=data.reading.filter(item=>!item.read).length;
 const reader=id('console').querySelector('.h2');
 reader.title=unread?unread+' 篇未读':'稍后阅读';
 reader.classList.toggle('pending',unread>0);
 reader.setAttribute('aria-description',reader.title);
}
