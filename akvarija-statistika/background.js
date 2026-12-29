importScripts('message-policy.js','preview.js','reconciliation.js','profiles.js','journal.js','mine-income.js','income.js','bills-store.js');
const DRIVE_CACHE='akvDriveCacheV1';
const KEY='akvDailyStats', STATE='akvSyncDeviceV1', HISTORY='akvHistoryV1', STATUS='akvSyncStatusV1', TRACK='akvTrackHere', PREFIX='akvDeviceV1:';
const MODE='akvTrackingModeV1';
const trackingMode=()=> 'auto';
const RESTORE='akvRestoreV1:', ARCHIVE='akvRestoredRecordsV1';
const REQUIRED_FIELDS=['fish','pizza','mine','earned','spent'];
const WS_FIELDS=['wsFishIncome','wsPizzaIncome','wsMineIncome','wsHospitalGross'];
const MARKET_FIELDS=['market','wsMarketIncome','marketFloor'];
const FIELDS=[...REQUIRED_FIELDS,'savedIn','savedOut',...WS_FIELDS,...MARKET_FIELDS];
const fmt=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Riga',year:'numeric',month:'2-digit',day:'2-digit'});
const day=()=>fmt.format(new Date());
const cutoff=()=>{const d=new Date(day()+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-29);return d.toISOString().slice(0,10)};
const num=x=>Number.isSafeInteger(x)&&x>=0?x:0;
function hospitalSnapshot(x){
 if(!x||typeof x.account!=='string'||!/^tw:\d{1,32}$/.test(x.account)||!Number.isSafeInteger(x.n)||x.n<0||x.n>1e9||!Number.isSafeInteger(x.ok)||x.ok<0||x.ok>x.n||!Number.isSafeInteger(x.net)||Math.abs(x.net)>1e9||!Number.isSafeInteger(x.at)||x.at<=0||x.at>8640000000000000)return null;
 return {account:x.account,n:x.n,ok:x.ok,net:x.net,at:x.at};
}
function hospitalLatest(a,b){if(!a)return b;if(!b)return a;if(a.account!==b.account)return b.at>a.at?b:a;return b.n>a.n||(b.n===a.n&&b.at>a.at)?b:a;}
const row=x=>{const r=Object.fromEntries(FIELDS.map(k=>[k,num(x?.[k])]));const h=hospitalSnapshot(x?.hospital);if(h)r.hospital=h;return r;};
function trim(days){const out={};for(const [d,r] of Object.entries(days||{}))if(/^\d{4}-\d{2}-\d{2}$/.test(d)&&d>=cutoff()&&d<=day())out[d]=row(r);return out;}
let queue=Promise.resolve();function run(fn){const p=queue.then(fn);queue=p.catch(()=>{});return p;}
async function readState(){const a=await store.get([STATE,KEY,TRACK,MODE,'akvLegacyBackupId']);let s=a[STATE];if(!s?.id){s={id:a.akvLegacyBackupId||crypto.randomUUID(),days:{},dirty:true,lastPush:0,baseline:null};const old=a[KEY];if(old?.day===day())s.days[day()]=row(old);await store.set({[STATE]:s});}s.days=trim(s.days);const mode=trackingMode(a);return {s,mode,tracking:mode!=='view'};}
// Merge cumulative snapshots per source ID, never sum the same source twice.
const validId=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(id)&&!['__proto__','constructor','prototype'].includes(id);
function mergeDays(a,b){const out=trim(a);for(const [d,r] of Object.entries(trim(b))){const q=out[d]??(out[d]=row());for(const k of FIELDS)q[k]=Math.max(q[k],r[k]);const h=hospitalLatest(q.hospital,r.hospital);if(h)q.hospital=h;}return out;}
async function readArchive(){return (await store.get(ARCHIVE))[ARCHIVE]||{};}
async function records(s){
 const all=Object.create(null);
 all[s.id]=trim(s.days);
 for(const [id,item] of Object.entries(await readArchive()))if(validId(id))all[id]=mergeDays(all[id],item.days);
 return all;
}
async function publishView(s){const all=await records(s),history={},hospitalDays=new Map();for(const days of Object.values(all))for(const [d,r] of Object.entries(days)){const t=history[d]??(history[d]=row());for(const k of FIELDS){if(k==='marketFloor')t[k]=Math.max(t[k],r[k]);else t[k]+=r[k];}if(r.hospital){const key=d+'|'+r.hospital.account;hospitalDays.set(key,hospitalLatest(hospitalDays.get(key),r.hospital));}}for(const [key,h] of hospitalDays){const t=history[key.split('|')[0]];t.hospitalCount=(t.hospitalCount||0)+h.n;t.hospitalNet=(t.hospitalNet||0)+h.net;t.hospitalKnown=true;}for(const t of Object.values(history))t.market=Math.max(t.market,t.marketFloor);applyDailyFloor(history,s.dailyFloors);incomeBreakdown(history,all,await incomeEntries());const fishCapped = s.fishCap?.day === day() &&
 (!s.baseline || s.fishCap.account === s.baseline.account);
const cache=currentCache();
const samples=s.walletSamples||[];
const key=[cache.timeline.length,samples.length,samples.at(-1)?.at].join('|');
if(cache.walletKey!==key){
 cache.walletKey=key;
 cache.estimate=walletEstimate(cache.timeline,samples,day());
}
const today={day:day(),walletEstimate:cache.estimate,fishCapped,...row(history[day()]),hospitalCount:history[day()]?.hospitalCount||0,hospitalNet:history[day()]?.hospitalNet||0,hospitalKnown:history[day()]?.hospitalKnown===true,...Object.fromEntries(incomeFields.map(k=>[k,history[day()]?.[k]||0])),incomeMismatch:history[day()]?.incomeMismatch===true};await store.set({[KEY]:today,[HISTORY]:history});return {today,history,devices:Object.keys(all).filter(id=>id!==correctionSource).length};}
function validateDays(days){if(!days||typeof days!=='object'||Array.isArray(days)||Object.keys(days).length>366)throw Error('Nepareizs dienu formāts.');for(const [d,r] of Object.entries(days)){if(!/^\d{4}-\d{2}-\d{2}$/.test(d)||!Number.isFinite(Date.parse(d+'T00:00:00Z'))||new Date(d+'T00:00:00Z').toISOString().slice(0,10)!==d||d>day()||!r||typeof r!=='object'||!REQUIRED_FIELDS.every(k=>Number.isSafeInteger(r[k])&&r[k]>=0)||!['savedIn','savedOut',...WS_FIELDS,...MARKET_FIELDS].every(k=>r[k]===undefined||Number.isSafeInteger(r[k])&&r[k]>=0))throw Error('Nederīgi dati datumam '+d);if(r.marketFloor!==undefined&&r.marketFloor>100)throw Error('Nederīgs tirgus dienas skaits.');if(r.hospital!==undefined&&(!hospitalSnapshot(r.hospital)||r.hospital.account!==player))throw Error('Nederīgi slimnīcas vai sveša konta dati.');}return trim(days);}
async function importBackup(s,data){let incoming;if(data?.format==='akvarija-statistika-backup'&&data.schema===1){if(!Array.isArray(data.records)||!data.records.length||data.records.length>100)throw Error('Nepareizs ierīču ierakstu skaits.');incoming=data.records;}else throw Error("Neatpazīts kopijas formāts.");
const clean=Object.create(null);for(const rec of incoming){if(!validId(rec?.id))throw Error('Nederīgs ierīces identifikators.');const days=validateDays(rec.days);clean[rec.id]=mergeDays(clean[rec.id],days);}if(!Object.values(clean).some(d=>Object.keys(d).length))throw Error('Failā nav datu pēdējo 30 dienu periodam.');const archive=await readArchive();const known=await records(s);let count=0;for(const [id,days] of Object.entries(clean)){if(!Object.keys(days).length)continue;const combined=mergeDays(known[id],days);if(id===s.id){const next=mergeDays(s.days,combined);if(JSON.stringify(next)!==JSON.stringify(s.days)){s.days=next;s.dirty=true;count++;}}else if(JSON.stringify(combined)!==JSON.stringify(mergeDays(known[id],{}))){archive[id]={days:mergeDays(archive[id]?.days,combined),pending:true};count++;}}await store.set({[ARCHIVE]:archive,[STATE]:s});return count;}
// A confirmed pair from one social message. Shared-bank-only changes are not wallet earnings.
function balanceKind(msg,b){
 const delta=msg.balance-b.balance;
 if(Number.isSafeInteger(msg.bank)&&Number.isSafeInteger(b.bank)&&b.bank>=0&&msg.bank-b.bank===-delta)return delta<0?'savedIn':'savedOut';
 return delta>0?'earned':'spent';
}
// Match one observed wallet credit to one confirmed server payment; never invent a balance.
function labelPayment(entry,kind){
 entry.activity={fish:'Makšķerēšana',pizza:'Picas nodošana',minePay:'Raktuvju samaksa',hospital:'Slimnīcas reģistratūra',market:'Tirgus'}[kind];
 entry.pizzaPaid=kind==='pizza';
 entry.wsConfirmed=true;
}
function matchWsCredits(s,entries,d){
 const pending=(s.wsPending||[]).filter(x=>x.day===d&&Date.now()-x.at<10000);let changed=false;
 for(const claim of [...pending]){
  const candidates=entries.filter(e=>e.day===d&&e.device===s.id&&e.session===claim.source&&(claim.kind==='hospital'?(['earned','spent'].includes(e.kind)&&!e.wsConfirmed&&!e.pizzaPaid&&(e.activity==='Neapstiprināts ienākums (WS)'||/Slimnīca|hospital/iu.test(e.location||''))):(e.kind==='earned'&&e.activity==='Neapstiprināts ienākums (WS)'))&&e.delta===claim.coins&&Math.abs(e.at-claim.at)<=2500);
  if(candidates.length!==1)continue;
  const entry=candidates[0];
  if(pending.filter(x=>x.source===claim.source&&x.coins===entry.delta&&Math.abs(entry.at-x.at)<=2500).length!==1)continue;
  labelPayment(entry,claim.kind);
  pending.splice(pending.indexOf(claim),1);changed=true;
 }
 s.wsPending=pending;return changed;
}
function interruptedPayment(s, msg, sender, date) {
 const prior=s.interrupted || s.baseline;
 if(!msg.rebaseline || !msg.account || !prior || prior.day!==date ||
    prior.account!==msg.account || prior.bank!==msg.bank || typeof prior.source!=='string' ||
    !prior.source.startsWith(String(sender.tab?.id)+':')) return null;
 const delta=msg.balance-prior.balance;
 if(delta<=0) return null;
 const pending=(s.wsPending||[]).filter(payment=>
  payment.source===prior.source && payment.day===date &&
  payment.at<=msg.observedAt && msg.observedAt-payment.at<=10000);
 if(pending.length!==1 || pending[0].coins!==delta || pending[0].before!==prior.balance) return null;
 return {baseline:prior, kind:pending[0].kind};
}

async function update(msg,sender,receivedAt,game){
 const activeId=(await rawLocal.get(ACTIVE))[ACTIVE];
 player=game?msg.account:activeId;
 if(!validPlayer(player)){
  if(msg.type==='akvSyncInfo')return {mode:trackingMode(await rawLocal.get([MODE,TRACK])),history:{},devices:0};
  throw Error('Vispirms atver spēli.');
 }
 if(game&&msg.type==='profile199'&&activeId!==player&&(!activeId||msg.focused===true))await rawLocal.set({[ACTIVE]:player});
 const cfg=await readCloud();
 if(!allowed(cfg,player)){
  if(game)return {ignored:true};
  if(msg.type==='akvSyncInfo')return {locked:true,account:player};
  throw Error('Pieslēdzies ar Twitch.');
 }
 if(game&&!['profile199','akvDailyGet','akvWsReset195'].includes(msg.type)){
  const grant=grants.get(sender.documentId);
  if(msg.focused!==true||grant?.account!==player||receivedAt>=grant.end)return {ignored:true};
 }
 let pending=false;
 if(msg.type==='profile199'||msg.type==='claim199'||msg.type==='akvSyncInfo'){
  if(msg.type==='claim199'&&msg.account!==player)throw Error('Konts mainījies.');
  pending=await migrate(msg.type==='claim199');
  

 }
 if(msg.type==='akvBillsGet')return billRead();
 if(msg.type==='akvJournalGet')return {...await journalRead(),samples:(await store.get(STATE))[STATE]?.walletSamples||[],history:(await store.get(HISTORY))[HISTORY]||{}};
 const {s,mode,tracking}=await readState();
 if(msg.type==='akvBillsObserve'||msg.type==='akvBillsWireStatus'){
  if(!tracking||mode==='auto'&&!msg.focused)return {ignored:true};
  if(msg.type==='akvBillsObserve'&&msg.data?.source==='server')return billObserve(msg.data);
  if(msg.status==='unknown-format')await store.set({akvBillsWireStatus:{at:receivedAt,status:msg.status}});
  return {ok:true};
 }
 const stamp=msg.snapshot?.at??msg.observedAt;
 const d=Number.isSafeInteger(stamp)&&stamp<=receivedAt&&receivedAt-stamp<30000?journalDay(stamp):journalDay(receivedAt);
let changed=false,wsAccepted=false,balanceAccepted=false;let journalNext=null;let importedCount=null;let currentMode=mode;const totals=s.days[d]??row();
 const source=String(sender.tab?.id??'')+':'+String(sender.documentId??msg.session??'');
 const active=tracking&&(mode==='always'||msg.focused===true);
 if(msg.day===d){
  if(msg.type==='akvDayCount'&&active&&msg.kind==='market'&&Number.isSafeInteger(msg.count)&&msg.count>=0&&msg.count<=100&&d===day()){
   if(msg.count>totals.marketFloor){totals.marketFloor=msg.count;s.days[d]=totals;s.dirty=true;changed=true;}
  }else if(msg.type==='akvDayCount'&&active&&activityKeys.includes(msg.kind)&&Number.isSafeInteger(msg.count)&&msg.count>0&&msg.count<=10000&&d===day()){
   s.dailyFloors=trim(s.dailyFloors);
   const counts=s.dailyFloors[d]??=row();
   if(msg.count>counts[msg.kind]){
    counts[msg.kind]=msg.count;
    s.dirty=true;changed=true;
   }
  }
  else if(msg.type==='akvHospital190'&&active){
   const h=hospitalSnapshot(msg.snapshot),old=totals.hospital;
   if(h&&h.account===player&&Math.abs(receivedAt-h.at)<30000&&journalDay(h.at)===d){
    const next=hospitalLatest(old,h);
    // Snapshot may decrease in coins after a penalty; do not merge fields by maximum.
    if(!old||next.account!==old.account||next.n!==old.n||next.ok!==old.ok||next.net!==old.net){totals.hospital=next;s.days[d]=totals;s.dirty=true;changed=true;}
    if(Number.isSafeInteger(msg.coins)&&msg.coins!==0&&Math.abs(msg.coins)<=1e9&&s.baseline?.source===source&&s.baseline?.wsVersion===195){
     const seen=s.hospitalClaims||{};const key=h.account;const prev=seen[key];
     if(!prev||prev.day!==d||h.n>prev.n){
      s.hospitalClaims={...seen,[key]:{day:d,n:h.n}};if(msg.coins>0){totals.wsHospitalGross+=msg.coins;s.days[d]=totals;s.dirty=true;}const pending=(s.wsPending||[]).filter(x=>x.day===d&&Date.now()-x.at<10000);pending.push({day:d,source,before:s.baseline.balance,at:h.at,coins:msg.coins,kind:'hospital'});s.wsPending=pending.slice(-100);changed=true;
      const own=await ownJournal();if(matchWsCredits(s,own,d))journalNext=own;
     }
    }
   }
  }
  else if(msg.type==='akvWsActivity189'&&active&&['fish','pizza','mine','minePay','market'].includes(msg.kind)&&Number.isSafeInteger(msg.coins)&&msg.coins>=0&&msg.coins<=1e9&&Number.isSafeInteger(msg.observedAt)&&Math.abs(receivedAt-msg.observedAt)<30000){
   wsAccepted=true;
   if(msg.kind==='fish' && msg.capped===true){
    s.fishCap={day:d,account:player};
   }
   if(msg.kind!=='minePay')totals[msg.kind]++;
   const field={fish:'wsFishIncome',pizza:'wsPizzaIncome',minePay:'wsMineIncome',market:'wsMarketIncome'}[msg.kind];if(field)totals[field]+=msg.coins;
   s.days[d]=totals;s.dirty=true;changed=true;
   if(msg.kind!=='mine'&&msg.coins>0&&s.baseline?.source===source&&s.baseline?.wsVersion===195){
    const pending=(s.wsPending||[]).filter(x=>x.day===d&&Date.now()-x.at<10000);
    pending.push({day:d,source,before:s.baseline.balance,at:msg.observedAt,coins:msg.coins,kind:msg.kind});s.wsPending=pending.slice(-100);changed=true;
    const own=await ownJournal();
    if(matchWsCredits(s,own,d))journalNext=own;
   }
  }
  else if(msg.type==='akvWsReset195'){
   if(s.baseline?.source===source){
    s.interrupted=msg.disconnected && s.wsPending?.length ? s.baseline : null;
    if(!s.interrupted)s.wsPending=[];
    s.baseline=null;
    changed=true;
   }
  }
  else if(msg.type==='akvDailyBalance'&&msg.wsVersion===195&&Number.isSafeInteger(msg.balance)&&msg.balance>=0&&(msg.bank===null||(Number.isSafeInteger(msg.bank)&&msg.bank>=0))&&(msg.account===null||typeof msg.account==='string'&&/^tw:\d{1,32}$/.test(msg.account))&&Number.isSafeInteger(msg.observedAt)&&Math.abs(receivedAt-msg.observedAt)<30000){
   let b=s.baseline;const same=b?.source===source&&b?.wsVersion===195&&b?.account===msg.account;
   if(!active){if(b?.source===source){s.baseline=null;changed=true;}}
   else if(same||!b||b.source===source||b.day!==d||msg.focused===true){
    const recovered=interruptedPayment(s,msg,sender,d);
    s.interrupted=null;
    if(recovered)b=recovered.baseline;
    if(recovered || (same&&!msg.rebaseline)){const delta=msg.balance-b.balance;if(delta){
     const kind=balanceKind(msg,b),transfer=['savedIn','savedOut'].includes(kind)?{bankBefore:b.bank,bankAfter:msg.bank}:null;
     journalNext=await journalAppend(s,{...msg,wsMode:true,activity:transfer?'Kopīgais krājkonts':kind==='earned'?'Neapstiprināts ienākums (WS)':'',...(transfer?{transfer}:{})},b,source,kind);
     if(recovered){
      const entry=journalNext.reduce((last,item)=>item.seq>last.seq?item:last);
      labelPayment(entry,recovered.kind);
     }else if(kind==='earned'||kind==='spent'){
      matchWsCredits(s,journalNext,d);
     }
     totals[kind]+=Math.abs(delta);s.days[d]=totals;s.dirty=true;
    }}
    if(!same||msg.rebaseline)s.wsPending=[];
    if(!recovered && (!same || msg.rebaseline)){
     const samples=(s.walletSamples||[]).filter(x=>x.day>=cutoff());
     const last=samples.at(-1);
     if(last?.day!==d || last.after!==msg.balance || last.bank!==msg.bank){
      samples.push({day:d,at:receivedAt,before:msg.balance,after:msg.balance,bank:msg.bank,checkpoint:true});
     }
     s.walletSamples=samples.slice(-500);
    }
    s.baseline={day:d,source,balance:msg.balance,bank:msg.bank,account:msg.account,wsVersion:195};changed=true;balanceAccepted=true;
   }
  }
 }
if(msg.type==='akvExportBackup'){const all=await records(s);return {format:'akvarija-statistika-backup',account:player,schema:1,version:chrome.runtime.getManifest().version,createdAt:new Date().toISOString(),records:Object.entries(all).map(([id,days])=>({id,days}))};}
if(msg.type==='akvImportBackup'){if(msg.data?.account!==player)throw Error("Kopija nav piesaistīta šim kontam.");importedCount=await importBackup(s,msg.data);changed=true;}
if(changed)await store.set(journalNext===null?{[STATE]:s}:{[STATE]:s,[JOURNAL_OWN]:journalNext});
 if(journalNext!==null){
  const c=currentCache();
  if(c.groups&&c.own&&journalNext.length===c.own.length+1){
   // journalAppend adds one unique WS entry. Label changes do not affect WS income.
   const last=journalNext.at(-1);
   c.timeline.push(last);
   for(const [key,g] of groupIncome([last])){
    const prior=c.groups.get(key);
    if(prior)prior.total+=g.total;else c.groups.set(key,g);
   }
  }else if(c.own?.length!==journalNext.length)journalCache=null;
  c.own=journalNext;
 }
 const view=await publishView(s);
 if(game)return {...view.today,wsAccepted,balanceAccepted,account:player};
 return {...view,mode:currentMode,account:player,pending,importedCount};
}
const rawLocal=chrome.storage.local;
chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
 const game=GAME_MESSAGES.has(msg?.type)&&gameSender(sender);
 if(!game&&!ownMessage(sender,msg?.type))return;
 const received=Date.now();
 run(()=>update(msg,sender,received,game)).then(reply,e=>reply({error:String(e.message||e)}));return true;
});
importScripts('cloud.js');
importScripts('toolbar.js');

importScripts('update-check.js');
