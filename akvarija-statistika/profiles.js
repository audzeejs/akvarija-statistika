// Accessed only from the service worker's serialized message queue.
const ACTIVE='akvActive199', MIGRATED='akvLegacyOwner199';
let player=null;
const validPlayer=x=>typeof x==='string'&&/^tw:\d{1,32}$/.test(x);
const keyFor=k=>[MODE,TRACK].includes(k)?k:'p/'+player+'/'+k;
const store={
 async get(keys){
  const list=[keys].flat(),raw=await chrome.storage.local.get(list.map(keyFor));
  return Object.fromEntries(list.map(k=>[k,raw[keyFor(k)]]));
 },
 set(values){
  if(!validPlayer(player))throw Error('Atver spēli un pieslēdzies.');
  return chrome.storage.local.set(Object.fromEntries(Object.entries(values).map(([k,v])=>[keyFor(k),v])));
 }
};
async function migrate(confirm=false){
 const local=chrome.storage.local;
 if((await local.get('akvEpoch/'+player))['akvEpoch/'+player])return false;
 if((await local.get(MIGRATED))[MIGRATED])return false;
 const old=await local.get([STATE,KEY,ARCHIVE,DRIVE_CACHE,JOURNAL_OWN,JOURNAL_CACHE,BILLS_OWN,BILLS_CACHE,HISTORY]);
 const state=old[STATE],sources=Object.create(null),owners=new Set();
 const note=x=>{if(validPlayer(x))owners.add(x)};
 note(state?.baseline?.account);note(state?.fishCap?.account);
 for(const id of Object.keys(state?.hospitalClaims||{}))note(id);
 function add(id,days){
  if(!validId(id))return;
  for(const r of Object.values(days||{}))note(r?.hospital?.account);
  sources[id]=mergeDays(sources[id],days);
 }
 if(state)add(state.id,state.days);
 else if(old[KEY]?.day)add('legacy',{[old[KEY].day]:old[KEY]});
 for(const [id,r] of Object.entries(old[ARCHIVE]||{}))add(id,r.days);
 for(const [id,days] of Object.entries(old[DRIVE_CACHE]||{}))add(id,days);
 // One read of the previous release's browser snapshots. No new sync writes.
 let synced={};try{synced=await chrome.storage.sync.get(null)}catch{if(!state)return false}
 for(const [k,v] of Object.entries(synced)){
  if(k.startsWith(PREFIX))add(k.slice(PREFIX.length),v?.days);
  if(k.startsWith(RESTORE))add(k.split(':')[2],v?.days);
 }
 const hasData=Object.values(sources).some(days=>Object.keys(days).length)||
  [JOURNAL_OWN,JOURNAL_CACHE,BILLS_OWN,BILLS_CACHE].some(k=>old[k]?.length);
 if(!hasData){await local.set({[MIGRATED]:'empty'});return false}
 if(owners.size>1)return 'conflict';
 if(owners.size===1&&!owners.has(player))return 'different';
 if(!owners.size&&!confirm)return true;
 const cur=await store.get([ARCHIVE,JOURNAL_CACHE,BILLS_CACHE]);
 const archive=cur[ARCHIVE]||{};
 for(const [id,days] of Object.entries(sources))archive[id]={days:mergeDays(archive[id]?.days,days)};
 await local.set({[MIGRATED]:player,[keyFor(ARCHIVE)]:archive,
  [keyFor(JOURNAL_CACHE)]:journalMerge(cur[JOURNAL_CACHE]||[],old[JOURNAL_OWN]||[],old[JOURNAL_CACHE]||[]),
  [keyFor(BILLS_CACHE)]:billMerge(cur[BILLS_CACHE],old[BILLS_OWN],old[BILLS_CACHE])});
 journalCache=null;
 return false;
}
