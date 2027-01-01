// Main world: passive server messages only; never send a request.
(() => {
 'use strict';
 const CHANNEL='akv-statistics-bills-v176', HELLO='akv-statistics-bills-ready-v176';
 const FIN='akv-statistics-finance-v187', FIN_HELLO='akv-statistics-finance-ready-v187';
 const ACT='akv-statistics-activity-v188', ACT_HELLO='akv-statistics-activity-ready-v188';
 let identity=null,hospital=null;
 const emitActivity=data=>{try{document.dispatchEvent(new CustomEvent(ACT,{detail:JSON.stringify(data)}));}catch{}};
 let socket=null, cached=null, finance=null;
 const observed=new WeakSet();
 const finite=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=1e9;
 const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
 function row(v){
  if(!obj(v)||![v.rent,v.power,v.total].every(finite)||Math.abs(v.rent+v.power-v.total)>1.01)return null;
  const lines=Array.isArray(v.lines)?v.lines.slice(0,200).filter(x=>obj(x)&&typeof x.def==='string'&&x.def.length<=100&&finite(x.sum)).map(x=>({def:x.def,n:Number.isSafeInteger(x.n)&&x.n>0&&x.n<=10000?x.n:1,sum:x.sum,on:x.on===true||x.on===1})):[];
  return {management:v.rent,electric:v.power,total:v.total,lines,solar:v.solar===true||v.solar===1,source:'server'};
 }
 function parse(m){
  if(!obj(m)||m.t!=='bills')return null;
  if(Object.hasOwn(m,'week'))return row(m.week);
  let r=row(m);if(r)return r;
  // Support older formats only when there is one unambiguous candidate. Never descend into unpaid/history arrays.
  const skip=/unpaid|paid|previous|history|past|old|archive/i;
  const candidates=[];
  function scan(v,depth){if(depth>3||!obj(v))return;for(const [k,x] of Object.entries(v)){if(skip.test(k)||!obj(x))continue;const r=row(x);if(r)candidates.push(r);else scan(x,depth+1);}}
  scan(m,0);return candidates.length===1?candidates[0]:null;
 }
 function emit(data){try{document.dispatchEvent(new CustomEvent(CHANNEL,{detail:JSON.stringify(data)}));}catch{}}
 // Pass the player's balance and place to the local journal.
 function emitFinance(data){try{document.dispatchEvent(new CustomEvent(FIN,{detail:JSON.stringify(data)}));}catch{}}
 function resetFinance(){finance=null;emitFinance(null);}
 function readFinance(m){
  if(!obj(m)||m.t!=='social'||!Number.isSafeInteger(m.funds)||m.funds<0)return null;
  const savings=Number.isSafeInteger(m.savings)&&m.savings>=0?m.savings:null;
  const kind=typeof m.place?.kind==='string'&&/^[a-zA-Z0-9_-]{1,32}$/.test(m.place.kind)?m.place.kind:null;
  return {funds:m.funds,savings,account:identity?.id??null,kind,mine:typeof m.place?.mine==='boolean'?m.place.mine:null,inTransit:m.inTransit===true,at:Date.now()};
 }
 // The game can change its query flags independently of its WebSocket route.
 // Trust only the same game origin, protocol and exact /ws path; message parsers still validate payloads.
 function validSocket(ws){try{const u=new URL(ws.url);return u.host===location.host&&u.pathname==='/ws'&&u.protocol===(location.protocol==='https:'?'wss:':'ws:');}catch{return false;}}
 function attach(ws){if(!validSocket(ws)||observed.has(ws))return;observed.add(ws);if(socket!==ws){if(socket)emitActivity({type:'disconnect'});socket=ws;cached=null;identity=null;hospital=null;resetFinance();}
  ws.addEventListener('message',ev=>{if(socket!==ws||typeof ev.data!=='string')return;if(/^\s*\{\s*"t"\s*:\s*"state"/.test(ev.data))return;let m;try{m=JSON.parse(ev.data);}catch{return;}if(m?.t==='social'){const data=readFinance(m);if(data){finance=data;emitFinance(data);}return;}if(m?.t!=='bills'){const a=akvWsActivity.parse(m);if(a){if(a.type==='identity'){if(identity?.id!==a.id){hospital=null;cached=null;}identity=a;}if(a.type==='hospital'){if(!identity)return;hospital={...a,coins:null,account:identity.id,at:Date.now()};emitActivity({...hospital,coins:a.coins});}else {
      emitActivity(a);
      // The confirmed catch can arrive before the next social snapshot.
      if(a.type==='fish' && identity && finance?.account===identity.id &&
         !finance.inTransit && finite(m.funds) && m.funds-finance.funds===a.coins && a.coins>0){
       finance={...finance,funds:m.funds,at:Date.now()};
       emitFinance(finance);
      }
     }}return;}const data=parse(m);if(!identity)return;if(!data){emit({account:identity.id,status:'unknown-format'});return;}cached={...data,account:identity.id};emit(cached);});
  ws.addEventListener('close',()=>{if(socket===ws){socket=null;cached=null;hospital=null;identity=null;resetFinance();emitActivity({type:'disconnect'});}});
 }
 const NativeSocket=WebSocket;
 // Attach on construction so the first welcome message is not missed. No extra connection.
 try{window.WebSocket=new Proxy(NativeSocket,{construct(target,args,newTarget){const ws=Reflect.construct(target,args,newTarget);try{attach(ws);}catch{}return ws;}});}catch{}
 document.addEventListener(HELLO,()=>{if(cached)emit(cached);});
 document.addEventListener(FIN_HELLO,()=>emitFinance(finance));
 document.addEventListener(ACT_HELLO,()=>{if(identity)emitActivity(identity);if(hospital)emitActivity(hospital);});

})();
