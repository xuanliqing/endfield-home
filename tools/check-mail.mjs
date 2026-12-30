import assert from 'node:assert/strict';
import {mailbox,tabUnread,feedUnread,readFeed,unreadSource,gmailMonitor} from '../site/mail.js';

const host='https://mail.google.com', inbox=host+'/mail/u/0/#inbox';
const sample={id:12,url:inbox,status:'complete',title:'收件箱 (12) - test@example.org - Gmail'};
const empty={...sample,title:'Inbox - test@example.org - Gmail'};
assert.equal(mailbox(host),0);
assert.equal(mailbox(host+'/mail/u/2/#inbox'),2);
for(const url of [undefined,'http://mail.google.com',host+'.example.org/',host+'/mail/u/0/#sent',host+'/mail/?q=a',inbox+'/thread','https://user@mail.google.com']){
 assert.equal(mailbox(url),null);
}
assert.equal(tabUnread(sample,0),true);
assert.equal(tabUnread(empty,0),false);
assert.equal(tabUnread(sample,1),null);
for(const [part,answer] of [['Inbox (1,300)',true],['收件匣（0）',false],['受信トレイ (3)',true],['Projects (1)',null]]){
 assert.equal(tabUnread({...sample,title:part+' - x@example.org - Gmail'},0),answer);
}
for(const patch of [{title:'Inbox (77)'},{url:inbox+'/draft'},{discarded:true},{frozen:true},{status:'loading'},{pendingUrl:host},{url:undefined}]){
 assert.equal(tabUnread({...sample,...patch},0),null);
}
const xml=n=>'<?xml version="1.0"?><feed xmlns="http://purl.org/atom/ns#"><title>Gmail inbox</title><fullcount>'+n+'</fullcount></feed>';
assert.equal(feedUnread(xml(0)),false);
assert.equal(feedUnread(xml(11)),true);
for(const bad of ['','<html>'+xml(2),xml(-1),xml('1a'),xml(''),'<feed><entry><fullcount>9</fullcount>','<feed><!--<fullcount>4</fullcount>--></feed>',xml(1)+xml(0)]){
 assert.equal(feedUnread(bad),null);
}
const reply=(body,type='application/atom+xml; charset=UTF-8')=>new Response(body,{headers:{'Content-Type':type}});
const log=[];
let cancel=false;
const feed=await readFeed(new AbortController().signal,async(url,options)=>{
 log.push([url,options]);
 return reply(new ReadableStream({
  start(c){
   const encoder=new TextEncoder();
   for(const s of ['<feed><full','count>14</fullcount>','<entry>'])c.enqueue(encoder.encode(s));
  },
  cancel(){cancel=true}
 }));
});
assert(cancel&&feed);
assert.equal(log[0][0],host+'/mail/feed/atom');
assert.equal(log[0][1].redirect,'error');
assert.equal(log[0][1].cache,'no-store');
assert.equal(log[0][1].credentials,'include');
assert.equal(await readFeed(null,async()=>reply(xml(4),'text/html')),null);
assert.equal(await readFeed(null,async()=>new Response('',{status:401})),null);
const never=()=>assert.fail('must not invoke fallback');
assert.equal((await unreadSource([sample],0,never)).unread,true);
assert.equal((await unreadSource([sample,empty],0,never)).unread,false);
assert.equal((await unreadSource([empty],0,never)).unread,false);
assert.equal((await unreadSource([sample],1,never)).unread,false);
assert.equal((await unreadSource([],0,async()=>true)).unread,true);
assert.equal((await unreadSource([],0,async()=>null)).unread,false);

// Installed extension simulation. No network or access to any actual user profile.
const fakeLink=href=>({href,attrs:{},classList:{toggle(k,v){this[k]=v}},
 setAttribute(k,v){this.attrs[k]=v},removeAttribute(k){delete this.attrs[k]}});
const links=[fakeLink(host),fakeLink(host+'/mail/u/1/#inbox'),fakeLink('https://example.org')];
const toggle={},status={},listeners={},values=new Map();
const listener=k=>({addListener(fn){listeners[k]=fn}});
let permitted=false,allow=false,pages=[sample],queries=0,hits=0,answer=async()=>reply(xml(0));
const matches={origins:[host+'/*']};
const env={
 location:{protocol:'https:'},navigator:{onLine:true},document:{
  hidden:false,querySelector:()=>links[0],querySelectorAll:()=>links,
  getElementById:id=>id==='gmail-toggle'?toggle:status,addEventListener(k,fn){listeners[k]=fn}
 },
 window:{addEventListener(k,fn){listeners[k]=fn}},
 localStorage:{getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)},
 chrome:{
  permissions:{onRemoved:listener('revoke'),request:async spec=>{assert.deepEqual(spec,matches);return permitted=allow},
   contains:async()=>permitted,remove:async()=>{permitted=false;return true}},
  tabs:{onUpdated:listener('updated'),onRemoved:listener('removed'),query:async spec=>{
   assert.deepEqual(spec,{url:host+'/mail/*'});queries++;return pages
  }}
 },
 fetch:async(...args)=>{hits++;return answer(...args)}
};
const restore=[];
for(const [k,value] of Object.entries(env)){
 const old=Object.getOwnPropertyDescriptor(globalThis,k);
 restore.push(()=>old?Object.defineProperty(globalThis,k,old):delete globalThis[k]);
 Object.defineProperty(globalThis,k,{value,configurable:true,writable:true});
}
const flags=()=>links.map(a=>a.classList.unread);
let monitor;
try{
 const preview=gmailMonitor();
 await preview.refresh();await preview.change(true);
 assert(toggle.disabled);assert(!permitted);
 location.protocol='chrome-extension:';
 monitor=gmailMonitor();
 await monitor.refresh();
 assert.equal(queries+hits,0);
 await monitor.change(true);
 assert(!toggle.disabled&&!toggle.checked);assert.equal(queries+hits,0);
 allow=true;
 await monitor.change(true);
 assert(toggle.checked);assert.deepEqual(flags(),[true,false,false]);assert.equal(hits,0);
 assert.equal(values.size,1);assert.equal([...values.values()][0],'1');
 pages=[empty];listeners.updated(12,{title:empty.title},empty);
 assert.deepEqual(flags(),[false,false,false]);
 await monitor.refresh();assert.match(status.textContent,/无未读/);
 pages=[];answer=async()=>reply(xml(3));
 await monitor.refresh();assert(links[0].classList.unread);assert.equal(hits,1);
 navigator.onLine=false;await listeners.offline();assert(!links[0].classList.unread);assert.equal(hits,1);
 navigator.onLine=true;answer=async()=>{throw new Error('offline')};
 await monitor.refresh();assert(!links[0].classList.unread);
 links[0].href='https://example.org';await monitor.refresh();assert.equal(hits,2);
 links[0].href=host;pages=[sample];await monitor.refresh();assert(links[0].classList.unread);
 document.hidden=true;await listeners.visibilitychange();assert(!links[0].classList.unread);
 document.hidden=false;await listeners.visibilitychange();assert(links[0].classList.unread);
 pages=[];const pending=Promise.withResolvers(),started=Promise.withResolvers();
 answer=async()=>{started.resolve();return pending.promise};
 const stale=monitor.refresh();await started.promise;
 await monitor.change(false);
 pending.resolve(reply(xml(33)));await stale;
 assert(!permitted&&!toggle.checked&&!values.size&&!links[0].classList.unread);
 pages=[sample];await monitor.change(true);listeners.revoke(matches);
 assert(!toggle.checked&&!values.size&&!links[0].classList.unread);
}finally{
 await monitor?.change(false);
 for(const fn of restore)fn();
}
console.log('Gmail simulated inbox, Atom, consent, account isolation, stale response and offline checks OK');
