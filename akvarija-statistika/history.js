if(new URLSearchParams(location.search).get('compact')==='1')document.getElementById('compactStyles').media='all';
let capDay=null,currentHistory={},period='day';
const compactDate=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Riga',year:'numeric',month:'2-digit',day:'2-digit'});
function renderCompact(){
 const today=compactDate.format(new Date()),d=new Date(today+'T12:00:00Z');let start=today;
 if(period==='week'){d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7);start=d.toISOString().slice(0,10);}
 if(period==='month')start=today.slice(0,7)+'-01';
 if(period==='all'){d.setUTCDate(d.getUTCDate()-29);start=d.toISOString().slice(0,10);}
 const data=Object.entries(currentHistory).filter(([date])=>date>=start&&date<=today).map(([,row])=>row);
 const totalFor=key=>data.reduce((sum,row)=>sum+n(row[key]),0);
 for(const [key,id,income,limit] of [
  ['fish','Fish','fishIncome',100],['pizza','Pizza','pizzaIncome',100],
  ['mine','Mine','mineIncome',100],['hospitalCount','Hospital','hospitalNet',100],['market','Market','marketIncome',100]
 ]){
  const count=document.getElementById('count'+id),money=document.getElementById('net'+id);
  const unknown=id==='Hospital'&&period!=='day'&&!data.some(row=>row.hospitalKnown);
  const value=totalFor(key),amount=totalFor(income);
  count.textContent=unknown?'—':format(value);
  count.className=period!=='day'?'':value>=limit||(key==='fish'&&capDay===today)?'limit-done':value>=limit-10?'limit-near':'';
  money.textContent=unknown?'—':format(amount);
  money.className=unknown?'':amount<0?'negative':amount>0?'positive':'';
 }
 for(const btn of document.querySelectorAll('[data-period]'))btn.setAttribute('aria-pressed',String(btn.dataset.period===period));
}
for(const btn of document.querySelectorAll('[data-period]'))btn.addEventListener('click',()=>{period=btn.dataset.period;renderCompact();});
const fields=['fish','pizza','mine','hospitalCount','market','earned','spent','savedIn','savedOut','fishIncome','pizzaIncome','mineIncome','hospitalNet','marketIncome','otherIncome'],n=v=>Number(v)||0,format=v=>v.toLocaleString('lv-LV');
function render(h){currentHistory=h||{};renderCompact();const rows=document.getElementById('rows');rows.replaceChildren();let total=0;for(const [d,r] of Object.entries(h||{}).sort((a,b)=>b[0].localeCompare(a[0]))){const net=n(r.earned)-n(r.spent);total+=net;const tr=document.createElement('tr');for(const [i,v] of [d,...fields.map(k=>['hospitalCount','hospitalNet'].includes(k)&&!r.hospitalKnown&&d!==compactDate.format(new Date())?'—':format(n(r[k]))),(net>0?'+':'')+format(net)].entries()){const td=document.createElement('td');td.textContent=v;if(i===fields.length+1)td.className=net<0?'negative':net>0?'positive':'';tr.append(td);}rows.append(tr);}updateReport(rows,'history');document.getElementById('summary').textContent='30 dienu neto peļņa: '+(total>0?'+':'')+format(total);}
async function load(){try{const s=await chrome.runtime.sendMessage({type:'akvSyncInfo'});if(s?.error||!s)throw Error(s?.error||'Nav atbildes');capDay=s.today?.fishCapped?s.today.day:null;render(s.history);document.getElementById('state').classList.remove('error');document.getElementById('state').textContent='Ierīču ieraksti: '+s.devices;}catch(e){document.getElementById('state').classList.add('error');document.getElementById('state').textContent=e.message;}}
watchProfile((c,a)=>{if(a!=='local')return; if(c.akvDailyStats){const t=c.akvDailyStats.newValue;capDay=t?.fishCapped?t.day:null;} if(c.akvHistoryV1||c.akvDailyStats)render(c.akvHistoryV1?.newValue??currentHistory);});
const st=document.getElementById('importState');
async function request(type,data){const s=await chrome.runtime.sendMessage({type,data});if(!s||s.error)throw Error(s?.error||'Nav atbildes');return s;}
async function action(btn,fn){btn.disabled=true;try{await fn();}catch(e){st.textContent=e.message;}finally{btn.disabled=false;}}
document.getElementById('export').addEventListener('click',e=>action(e.currentTarget,async()=>{const data=await request('akvExportBackup');const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='akvarija-statistika-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);st.textContent='Rezerves kopija sagatavota.';}));
async function restore(data){const s=await request('akvImportBackup',data);st.textContent=s.importedCount?'Atjaunoti ierīču ieraksti: '+s.importedCount+'.':'Nav jaunāku datu — nekas nav dubultots.';await load();}
document.getElementById('import').addEventListener('click',e=>action(e.currentTarget,async()=>{const f=document.getElementById('file').files[0];if(!f)throw Error('Izvēlies JSON failu.');if(f.size>1000000)throw Error('Fails ir pārāk liels.');await restore(JSON.parse(await f.text()));}));
load();
