// Read-only log of exactly the balance deltas counted by background.js.
const JOURNAL_OWN='akvMoneyJournalOwnV1', JOURNAL_CACHE='akvMoneyJournalCacheV1', JOURNAL_STATUS='akvMoneyJournalStatusV1';
const JOURNAL_MARKER='akvarija-money-journal-v1';
const journalDay=t=>fmt.format(new Date(t));
function cleanJournal(entries){
 const firstDay=cutoff(), today=day();
 const out=new Map();for(const e of Array.isArray(entries)?entries:[]){
  if(!e||!validId(e.id)||!validId(e.device)||!Number.isSafeInteger(e.at)||e.at<0||e.at>8640000000000000||!Number.isSafeInteger(e.before)||e.before<0||!Number.isSafeInteger(e.after)||e.after<0||e.before===e.after)continue;
  const d=journalDay(e.at);if(d<firstDay||d>today)continue;
  out.set(e.id,{id:e.id,device:e.device,at:e.at,seq:Number.isSafeInteger(e.seq)&&e.seq>=0?e.seq:0,day:d,before:e.before,after:e.after,delta:e.after-e.before,focused:e.focused===true,activity:out.get(e.id)?.wsConfirmed===true?out.get(e.id).activity:String(e.activity||'').slice(0,80),wsConfirmed:e.wsConfirmed===true||out.get(e.id)?.wsConfirmed===true,wsMode:e.wsMode===true||out.get(e.id)?.wsMode===true,location:String(e.location||'').slice(0,80),session:String(e.session||'').slice(0,120),kind:((e.kind==='savedIn'&&e.after<e.before)||(e.kind==='savedOut'&&e.after>e.before))&&Number.isSafeInteger(e.bankBefore)&&e.bankBefore>=0&&Number.isSafeInteger(e.bankAfter)&&e.bankAfter>=0&&e.bankAfter-e.bankBefore===e.before-e.after?e.kind:e.after>e.before?'earned':'spent',pizzaPaid:e.pizzaPaid===true&&e.after>e.before&&e.kind!=='savedOut'||out.get(e.id)?.pizzaPaid===true,bankBefore:Number.isSafeInteger(e.bankBefore)&&e.bankBefore>=0?e.bankBefore:null,bankAfter:Number.isSafeInteger(e.bankAfter)&&e.bankAfter>=0?e.bankAfter:null});
 }return [...out.values()].sort((a,b)=>a.at-b.at||a.device.localeCompare(b.device)||a.seq-b.seq||a.id.localeCompare(b.id));
}
function journalMerge(...lists){return cleanJournal(lists.flat());}
async function journalAppend(s,msg,b,source,kind){
 const at=Number.isSafeInteger(msg.observedAt)&&Math.abs(Date.now()-msg.observedAt)<86400000&&journalDay(msg.observedAt)===msg.day?msg.observedAt:Date.now();
 const old=await ownJournal();
 const seq=old.reduce((max,e)=>Math.max(max,e.seq||0),0)+1;
 const entry={id:crypto.randomUUID(),device:s.id,at,seq,before:b.balance,after:msg.balance,focused:msg.focused,wsMode:msg.wsMode===true,activity:msg.activity,location:msg.location,session:source,kind,bankBefore:kind==='savedIn'||kind==='savedOut'?msg.transfer.bankBefore:null,bankAfter:kind==='savedIn'||kind==='savedOut'?msg.transfer.bankAfter:null};
 const clean=cleanJournal([entry]);
 if(!clean.length)throw Error('Nederīgs žurnāla ieraksts.');
 old.push(clean[0]);
 return old;
}
async function journalRead(){const data=await store.get([JOURNAL_OWN,JOURNAL_CACHE,JOURNAL_STATUS]);return {entries:journalMerge(data[JOURNAL_OWN]||[],data[JOURNAL_CACHE]||[]),status:data[JOURNAL_STATUS]||{}};}

// One worker, one serialized queue. Discard cached data on player or Riga day change.
let journalCache;
function currentCache(){
 const date=day();
 if(journalCache?.player!==player||journalCache.date!==date)journalCache={player,date};
 return journalCache;
}
async function ownJournal(){
 const c=currentCache();
 if(!c.own)c.own=cleanJournal((await store.get(JOURNAL_OWN))[JOURNAL_OWN]);
 // Payment matching edits entries, so isolate tentative changes until storage succeeds.
 return c.own.map(e=>({...e}));
}
async function incomeEntries(){
 const c=currentCache();
 if(!c.groups){
  const data=await store.get([JOURNAL_OWN,JOURNAL_CACHE]);
  c.own=cleanJournal(data[JOURNAL_OWN]);
  const all=journalMerge(c.own,data[JOURNAL_CACHE]||[]);
  // The merged snapshot has unique IDs. Retain the same income totals and
  // mismatch checks as a full scan, including legacy non-WS classifications.
  c.timeline=all;
  c.groups=groupIncome(all);
 }
 return c.groups;
}
