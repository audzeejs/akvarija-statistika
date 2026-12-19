// Daily first/last actual observations, merged by time, never added across browsers.
const BILLS_OWN='akvBillsOwnV1',BILLS_CACHE='akvBillsCacheV1',BILLS_STATUS='akvBillsStatusV1',BILLS_MARKER='akvarija-bills-v1';
function billClean(v){if(!v||!Number.isSafeInteger(v.at)||v.at<0||v.at>Date.now()+300000)return null;
 const nums=['management','electric','total'];if(!nums.every(k=>typeof v[k]==='number'&&Number.isFinite(v[k])&&v[k]>=0&&v[k]<=1e9)||Math.abs(v.management+v.electric-v.total)>1.01)return null;
 const d=fmt.format(new Date(v.at));const oldest=new Date(day()+'T12:00:00Z');oldest.setUTCDate(oldest.getUTCDate()-89);if(d<oldest.toISOString().slice(0,10)||d>day())return null;
 const result={at:v.at,management:v.management,electric:v.electric,total:v.total,due:String(v.due||'').slice(0,100)};
 if(['server','panel'].includes(v.source))result.source=v.source;
 if(Array.isArray(v.lines))result.lines=v.lines.slice(0,200).filter(x=>x&&typeof x.def==='string'&&x.def.length<=100&&typeof x.sum==='number'&&Number.isFinite(x.sum)&&x.sum>=0&&x.sum<=1e9).map(x=>({def:x.def,n:Number.isSafeInteger(x.n)&&x.n>0&&x.n<=10000?x.n:1,sum:x.sum,on:x.on===true}));
 if(typeof v.solar==='boolean')result.solar=v.solar;
 return result;}
function billMerge(...lists){const out=new Map();for(const list of lists)for(const r of Array.isArray(list)?list:[]){for(const v of [r?.first,r?.last]){const n=billClean(v);if(!n)continue;const d=fmt.format(new Date(n.at));const old=out.get(d);if(!old)out.set(d,{day:d,first:n,last:n});else{if(n.at<old.first.at)old.first=n;if(n.at>old.last.at)old.last=n;}}}return [...out.values()].sort((a,b)=>a.day.localeCompare(b.day));}
async function billObserve(data){const v=billClean({...data,at:Date.now()});if(!v)throw Error('Nederīgs rēķina nolasījums.');const old=(await store.get(BILLS_OWN))[BILLS_OWN]||[];const rows=billMerge(old,[{first:v,last:v}]);await store.set({[BILLS_OWN]:rows,...(v.source==='server'?{akvBillsWireStatus:{at:v.at,status:'ok'}}:{})});return {ok:true};}
async function billRead(){const a=await store.get([BILLS_OWN,BILLS_CACHE,BILLS_STATUS,'akvBillsWireStatus']);return {rows:billMerge(a[BILLS_OWN],a[BILLS_CACHE]),status:a[BILLS_STATUS]||{},wire:a.akvBillsWireStatus||{}};}
