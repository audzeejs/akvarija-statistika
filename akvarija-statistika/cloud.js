const API=STATS_ORIGIN+'/api/v1/',CLOUD='akvCloud1993';
const API_ROUTES=new Set(['me','sync','details','lease','logout','erase']);
const accountNow=async()=> (await rawLocal.get(ACTIVE))[ACTIVE];
const readCloud=async()=> (await rawLocal.get(CLOUD))[CLOUD]||{};
const allowed=(cfg,id)=>validPlayer(id)&&cfg?.id===id&&!!cfg.login&&Date.now()<cfg.until;
async function api(path,id,body,cursor){
 if(!API_ROUTES.has(path))throw Error('Nederīgs API ceļš.');
 const headers={};
 if(id){
  const key='akvEpoch/'+id;
  const epoch=(await rawLocal.get(key))[key];
  if(epoch)headers['X-Akv-Epoch']=epoch;
 }
 if(path==='me')headers['X-Akv-Version']=chrome.runtime.getManifest().version;
 if(id)headers['X-Akv-Player']=id;
 const packed=body instanceof Blob;
 if(cursor!==undefined)headers['X-Akv-Cursor']=String(cursor);
 if(body)headers['Content-Type']=packed?'application/gzip':'application/json';
 const r=await fetch(API+path,{method:body?'POST':'GET',body:packed?body:body?JSON.stringify(body):undefined,headers,credentials:'include',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(12000)});
 if(!r.ok)throw Error(String(r.status));
 return r.json();
}
async function clearPlayer(id,epoch){
 const local=await rawLocal.get(null);
 const prefix='p/'+id+'/';
 const keys=Object.keys(local).filter(key=>key.startsWith(prefix));
 if(local[MIGRATED]===id)
  keys.push(STATE,KEY,ARCHIVE,DRIVE_CACHE,JOURNAL_OWN,JOURNAL_CACHE,BILLS_OWN,BILLS_CACHE,HISTORY);
 await rawLocal.remove(keys);
 await rawLocal.set({['akvEpoch/'+id]:epoch});
 journalCache=null;
 grants.clear();
}

let running;
function synchronize(action='sync'){
 if(running)return action==='sync'?running:running.then(()=>synchronize(action));
 running=exchange(action).finally(()=>{running=null});
 return running;
}
async function exchange(action){
 const cfg=await readCloud();
 if(action==='erase'){
  if(!allowed(cfg,await accountNow())||!cfg.canErase)throw Error('Vispirms pieslēdzies ar Twitch.');
  await rawLocal.set({[CLOUD]:{text:'Datu dzēšana…'}});
  try{
   const result=await api('erase',cfg.id,{confirm:true});
   if(typeof result.epoch!=='string'||!result.epoch)throw Error();
   await run(()=>clearPlayer(cfg.id,result.epoch));
   await rawLocal.set({[CLOUD]:{text:'Dati dzēsti. Pieslēdzies, lai sāktu no jauna.',erased:true}});
  }catch{
   await rawLocal.set({[CLOUD]:{text:'Dzēšanu nevarēja apstiprināt. Pieslēdzies vēlreiz.',erased:true}});
   throw Error('Dzēšanu nevarēja apstiprināt. Pieslēdzies vēlreiz.');
  }
  return;
 }
 if(action==='logout'){
  await rawLocal.set({[CLOUD]:{text:'Sinhronizācija izslēgta'}});
  try{if(cfg.id)await api('logout',cfg.id,{})}catch(e){
   if(e.message!=='401')await chrome.tabs.create({url:'https://akvastats.vps.webdock.cloud/auth/logout'});
  }
  return;
 }
 if(!cfg.id&&!cfg.pending)return;
 const set=text=>rawLocal.set({[CLOUD]:{...cfg,text}});
 try{
  
  const me=await api('me');
  if(!validPlayer(me.player)||!me.login||!Number.isFinite(me.end))throw Error('401');
  const current=await accountNow();
  if((cfg.id&&me.player!==cfg.id)||(current&&current!==me.player))throw Error('403');
  const epoch=me.epoch||'',key='akvEpoch/'+me.player;
  if(epoch!==''
    &&(await rawLocal.get(key))[key]!==epoch){
   await rawLocal.set({[CLOUD]:{pending:true,text:'Atjauno savienojumu…'}});
   await run(()=>clearPlayer(me.player,epoch));
  }
  if(!current)await rawLocal.set({[ACTIVE]:me.player});
  cfg.id=me.player;cfg.pending=false;cfg.until=me.end;
  cfg.login=me.login;cfg.admin=me.admin===true;cfg.canErase=me.canErase===true;
  if(!allowed(await readCloud(),cfg.id)||(await readCloud()).admin!==cfg.admin||(await readCloud()).canErase!==cfg.canErase)await set('Sinhronizē…');
  const {snapshot,floors}=await run(async()=>{
   player=cfg.id;
   await migrate();const {s,tracking}=await readState();
   return {snapshot:tracking?await records(s):{},floors:tracking?trim(s.dailyFloors):{}};
  });
  const result=await api('sync',cfg.id);
  if(result.player!==cfg.id||!Array.isArray(result.rows))throw Error('403');
  const remote=Object.create(null);
  for(const {source,day:d,values:v} of result.rows){
   if(!validId(source)||!/^\d{4}-\d{2}-\d{2}$/.test(d)||!FIELDS.every(k=>MARKET_FIELDS.includes(k)&&v[k]===undefined||Number.isSafeInteger(v[k])&&v[k]>=0)||v.marketFloor>100||v.hospital&&v.hospital.account!==cfg.id)throw Error('422');
   (remote[source]??={})[d]=row(v);
  }
  reconcileDaily(snapshot,remote,floors);
  const supportsMarket=result.market===true;
  const supportsMarketFloor=result.marketFloor===true;
  const syncFields=FIELDS.filter(k=>k==='marketFloor'?supportsMarketFloor:!MARKET_FIELDS.includes(k)||supportsMarket);
  const changes=[];
  for(const [source,days] of Object.entries(snapshot))for(const [d,values] of Object.entries(days)){
   const r=remote[source]?.[d],h=values.hospital;
   if(!r||syncFields.some(k=>values[k]>r[k])||h&&hospitalLatest(r.hospital,h)===h)changes.push({source,day:d,values:Object.fromEntries(Object.entries(values).filter(([k])=>k==='hospital'||syncFields.includes(k)))});
  }
  for(let i=0;i<changes.length;i+=15){
   if(await accountNow()!==cfg.id)throw Error('403');
   if(!(await api('sync',cfg.id,changes.slice(i,i+15))).ok)throw Error('422');
  }
  await run(async()=>{
   player=cfg.id;
   const {s}=await readState(),archive=await readArchive();
   for(const [source,days] of Object.entries(remote)){
    if(source===s.id)s.days=mergeDays(s.days,days);
    else archive[source]={days:mergeDays(archive[source]?.days,days)};
   }
   if(snapshot[correctionSource])archive[correctionSource]={days:mergeDays(archive[correctionSource]?.days,snapshot[correctionSource])};
   if(result.rows.length||snapshot[correctionSource])await store.set({[STATE]:s,[ARCHIVE]:archive});
   await publishView(s);
  });
  await syncDetails(cfg.id);
  cfg.last=Date.now();
  await set(supportsMarket&&supportsMarketFloor?'Sinhronizēts':'Sinhronizēts · Tirgus dienas dati lokāli');
 }catch(e){
  if(e.message==='401'||e.message==='403'){
   cfg.until=0;cfg.login='';
   if(e.message==='403')cfg.pending=false;
  }
  await set(({'401':'Pieslēdzies ar Twitch','403':'Konti nesakrīt','422':'Pārbaudi dienas datus'})[e.message]||'Nav savienojuma ar serveri');
 }
}
chrome.runtime.onMessage.addListener((m,from,reply)=>{
 if(authReturnSender(from)&&m?.cloud==='returned'){
  (async()=>{
   const tab=from.tab?.id;
   const {loginTab}=await chrome.storage.session.get('loginTab');
   if(tab!==loginTab||!Number.isInteger(tab))return reply({ok:false});
   await chrome.storage.session.remove('loginTab');
   await chrome.tabs.update(tab,{url:chrome.runtime.getURL('connected.html')});
   await synchronize('returned');
   reply({ok:true});
  })().catch(()=>reply({ok:false}));return true;
 }
 if(!extensionPage(from,'popup.html')||!['connect','sync','logout','erase'].includes(m?.cloud))return;
 (async()=>{
  if(m.cloud==='connect'){
   const id=await accountNow();
   
   if(running)await running;
   await rawLocal.set({[CLOUD]:{pending:true,text:'Gaida Twitch apstiprinājumu'}});
   const url='https://akvastats.vps.webdock.cloud/auth/login';
   const parent=await chrome.windows.getCurrent();
   const width=500,height=680;
   const left=Math.round(parent.left+(parent.width-width)/2);
   const top=Math.max(parent.top,Math.round(parent.top+(parent.height-height)/2));
   const w=await chrome.windows.create({url:'about:blank',type:'popup',width,height,left,top,focused:true})
    .catch(()=>chrome.windows.create({url:'about:blank',type:'popup',width,height}));
   const tab=w.tabs?.[0]||(await chrome.tabs.query({windowId:w.id}))[0];
   await chrome.storage.session.set({loginTab:tab.id});
   await chrome.tabs.update(tab.id,{url});
   return;
  }
  await synchronize(m.cloud);
 })().then(()=>reply({ok:true}),e=>reply({error:e.message}));
 return true;
});
chrome.alarms.onAlarm.addListener(a=>{if(a.name==='daily1992')synchronize()});
chrome.alarms.get('daily1992').then(a=>{if(!a)chrome.alarms.create('daily1992',{periodInMinutes:2})});

async function syncDetails(id){
 const INDEX='detail1993';
 const local=fn=>run(async()=>{player=id;return fn()});
 const meta=await local(async()=>(await store.get(INDEX))[INDEX]||{cursor:0,marks:{}});
 const marks=new Map(Object.entries(meta.marks));
 const downloaded=[],bills=[];
 let page;
 do{
  page=await api('details',id,null,meta.cursor);
  if(page.player!==id)throw Error('403');
  for(const item of page.rows){
   const v=item.payload;meta.cursor=item.rev;
   marks.set(item.k,item.rank);
   if(item.k.startsWith('j'))downloaded.push(v);
   else bills.push({first:v,last:v});
  }
 }while(page.more);
 const data=await local(async()=>{
  const {tracking}=await readState();
  const updates={};
  if(downloaded.length){
   const a=await store.get([JOURNAL_CACHE,JOURNAL_OWN]);
   const own=cleanJournal(a[JOURNAL_OWN]),ids=new Set(own.map(e=>e.id));
   updates[JOURNAL_CACHE]=journalMerge(a[JOURNAL_CACHE]||[],downloaded).filter(e=>!ids.has(e.id));
   updates[JOURNAL_OWN]=journalMerge(own,downloaded.filter(e=>ids.has(e.id)));
   journalCache=null;
  }
  if(bills.length)updates[BILLS_CACHE]=billMerge((await store.get(BILLS_CACHE))[BILLS_CACHE],bills);
  if(Object.keys(updates).length){
   await store.set(updates);await publishView((await readState()).s);
  }
  return {tracking,entries:(await journalRead()).entries,rows:(await billRead()).rows};
 });
 const pending=[],keep={};
 function add(k,rank,v){
  if((marks.get(k)??-1)<rank){
   if(!data.tracking)return;
   pending.push(v);
  }
  keep[k]=Math.max(rank,marks.get(k)??-1);
 }
 for(const v of data.entries)add('j'+v.id,2*Number(v.wsConfirmed)+Number(v.pizzaPaid),v);
 for(const r of data.rows){
  add('b'+r.first.at,0,r.first);
  if(r.last.at!==r.first.at)add('b'+r.last.at,0,r.last);
 }
 async function push(batch){
  const raw=new Blob([JSON.stringify(batch)]);
  if(raw.size<290000){
   const compressed=await new Response(raw.stream().pipeThrough(new CompressionStream('gzip'))).blob();
   if(compressed.size<=12000){
    if(await accountNow()!==id)throw Error('403');
    if(!(await api('details',id,compressed)).ok)throw Error('422');
    return;
   }
  }
  if(batch.length===1)throw Error('422');
  const mid=batch.length>>1;await push(batch.slice(0,mid));await push(batch.slice(mid));
 }
 for(let i=0;i<pending.length;i+=200)await push(pending.slice(i,i+200));
 if(pending.length||bills.length||downloaded.length)await local(()=>store.set({[INDEX]:{cursor:meta.cursor,marks:keep}}));
}

// A document owns its grant only until the conservative local deadline.
const grants=new Map();
chrome.runtime.onMessage.addListener((m,from,reply)=>{
 if(m?.type!=='lease195'||!gameSender(from))return;
 const doc=from.documentId,account=m.account;
 (async()=>{
  if(!allowed(await readCloud(),account))return {end:0};
  const started=Date.now(),token=m.token;
  if(typeof token!=='string'||!/^([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/.test(token)||
     (m.release!==undefined&&typeof m.release!=='boolean'))return {end:0};
  if(m.release&&grants.get(doc)?.token===token)grants.delete(doc);
  const r=await api('lease',account,{op:m.release?'release':'take'},token);
  if(m.release)return {end:0};
  const end=r.ttl===10000?started+9500:0;
  if(end>Date.now())grants.set(doc,{token,account,end});
  for(const [key,v] of grants)if(v.end<=Date.now())grants.delete(key);
  return {end};
 })().then(reply,()=>{if(chrome.action)self.toolbarFault();reply({error:true})});
 return true;
});
