// A single background check for all tabs. Only the public GitHub manifest is fetched; no game/account data is sent.
(()=>{
 const KEY='akvUpdateStatusV1', ALARM='akvUpdateCheckV1';
 const URL='https://raw.githubusercontent.com/audzeejs/akvarija-statistika/main/akvarija-statistika/manifest.json';
 const installed=chrome.runtime.getManifest().version;
 const valid=v=>typeof v==='string'&&/^\d{1,5}(?:\.\d{1,5}){0,3}$/.test(v);
 function newer(a,b){
  if(!valid(a)||!valid(b))return false;
  const x=a.split('.').map(Number),y=b.split('.').map(Number);
  for(let i=0;i<4;i++){const d=(x[i]||0)-(y[i]||0);if(d)return d>0;}
  return false;
 }
 let pending=null;
 async function probe(){
  const old=(await chrome.storage.local.get(KEY))[KEY];
  const now=Date.now();
  if(old?.installed===installed&&now-old.attemptedAt>=0&&now-old.attemptedAt<5*60e3)return old;
  try{
   const r=await fetch(URL,{credentials:'omit',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(6000)});
   if(!r.ok)throw Error('Version check failed');
   const {version}=await r.json();if(!valid(version))throw Error('Invalid version');
   const status={installed,version,available:newer(version,installed),attemptedAt:now,checkedAt:now};
   await chrome.storage.local.set({[KEY]:status});return status;
  }catch{
   // A network error is not proof that the installed version is current.
   const version=valid(old?.version)?old.version:null;
   const status={installed,version,available:newer(version,installed),attemptedAt:now,checkedAt:old?.checkedAt||0};
   await chrome.storage.local.set({[KEY]:status});return status;
  }
 }
 function check(){if(!pending)pending=probe().finally(()=>{pending=null});return pending;}
 function safeCheck(){check().catch(()=>{});}
 chrome.runtime.onInstalled.addListener(safeCheck);
 chrome.runtime.onStartup.addListener(safeCheck);
 chrome.alarms.onAlarm.addListener(a=>{if(a.name===ALARM)safeCheck();});
 chrome.alarms.get(ALARM).then(a=>{if(!a)return chrome.alarms.create(ALARM,{periodInMinutes:30});}).catch(()=>{});
 chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
  if(msg?.type!=='akvUpdateCheck'||!extensionPage(sender,'popup.html'))return;
  check().then(reply,()=>reply(null));return true;
 });
 safeCheck();
})();
