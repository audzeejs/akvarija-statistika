// Independent, read-only daily activity counter. No canvas reads or game-state changes.
(()=>{'use strict';
const KEY='akvDailyStats', SHOW='akvDailyVisible', MODE='akvTrackingModeV1';
const BILLS_OWN='akvBillsOwnV1', BILLS_CACHE='akvBillsCacheV1';
let billOwn=[],billCache=[];
let profile=null,cloud=null;
const access=()=>!!profile&&cloud?.id===profile&&!!cloud.login&&cloud.until>Date.now();
let mode='auto',modeReady=false;
// Keep an existing grant while the game is visible on another monitor.
const focused=()=>document.visibilityState==='visible' &&
 (document.hasFocus() || (lease?.account===profile && lease?.end>Date.now()));
let lease=null;
const collecting=()=>access()&&modeReady&&focused()&&lease?.account===profile&&Date.now()<lease.end;
function release(){
 const prev=lease;if(!prev)return;
 lease=null;resetBalance(true);lastHospitalSignature=null;
 akvRuntimeGuard.send({type:'lease195',account:prev.account,token:prev.token,release:true}).catch(()=>{});
}
function heartbeat(){
 if(lease&&(!focused()||!access()||profile!==lease.account))release();
 if(!focused()||!access()||!modeReady)return;
 const l=lease??={account:profile,token:crypto.randomUUID(),end:0,next:0};
 if(l.busy||l.next>Date.now())return;
 l.busy=true;
 akvRuntimeGuard.send({type:'lease195',account:profile,token:l.token}).then(r=>{
  if(lease!==l||!focused()||!access()||profile!==l.account)return;
  const prior=collecting();
  if(r&&!r.error)l.end=r.end;
  l.next=Date.now()+(collecting()?3500:900);
  if(!prior&&collecting()){
   resetBalance();lastHospitalSignature=null;
   for(const kind of ['finance-ready-v187','activity-ready-v188','bills-ready-v176'])
    document.dispatchEvent(new Event('akv-statistics-'+kind));
   submitBalance();
  }
 }).catch(()=>{}).finally(()=>{l.busy=false});
}
akvRuntimeGuard.on(window,'pagehide',release);
akvRuntimeGuard.on(document,'visibilitychange',()=>{if(document.hidden)release();});
const dateFmt=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Riga',year:'numeric',month:'2-digit',day:'2-digit'});
const day=()=>dateFmt.format(new Date());
const empty=()=>({day:day(),fish:0,pizza:0,mine:0,market:0,earned:0,spent:0,savedIn:0,savedOut:0,fishIncome:0,pizzaIncome:0,mineIncome:0,marketIncome:0,hospitalCount:0,hospitalNet:0,hospitalKnown:false,otherIncome:0});
let stats=empty(),show=true,host=null,fields={},lastDay='',ready=false;
let updateStatus=null;
const UPDATE_KEY='akvUpdateStatusV1';
function renderUpdateBadge(){
 const badge=fields.updateBadge;if(!badge)return;
 const current=chrome.runtime.getManifest().version;
 const version=updateStatus?.installed===current&&updateStatus.available===true?updateStatus.version:null;
 badge.hidden=!version;
 if(version){const title='Pieejams atjauninājums '+version+' (tev ir '+current+'). Atvērt GitHub.';badge.title=title;badge.setAttribute('aria-label',title);}
}
let moneyEl=null,gameHudEl=null,hudBounds=null,nextScan=0,scanDelay=500;
let marketMarkerEl=null,marketMode=false,nextMarketScan=0,lastGameHudWidth=null;
let financeSample=null,lastHospitalSignature=null,lastSent=null,needsBaseline=true,lastFocus=null;
let balanceGeneration=0;
const moneySession=String(Date.now())+'-'+Math.random().toString(36).slice(2);
const visible=e=>!!e&&e.isConnected&&e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden'&&getComputedStyle(e).display!=='none';
// Only display stored actual readings, never a calculated or historical-week bill.
function billWeek(d){const t=new Date(d+'T12:00:00Z');t.setUTCDate(t.getUTCDate()-(t.getUTCDay()+6)%7);return t.toISOString().slice(0,10);}
function latestHudBill(){
 const d=day(),week=billWeek(d),now=Date.now();let last=null;
 for(const rows of [billOwn,billCache])for(const row of Array.isArray(rows)?rows:[])for(const v of [row?.first,row?.last]){
  if(!v||!Number.isSafeInteger(v.at)||v.at<0||v.at>now+300000||![v.electric,v.management,v.total].every(x=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=1e9)||Math.abs(v.electric+v.management-v.total)>1.01)continue;
  const date=dateFmt.format(new Date(v.at));if(date> d||billWeek(date)!==week)continue;
  if(!last||v.at>last.at)last=v;
 }
 return last;
}
const billAmount=new Intl.NumberFormat('lv-LV',{maximumFractionDigits:2});
function makeBillHud(){
 const panel=document.createElement('div');panel.className='bar billHud';panel.hidden=true;panel.setAttribute('role','group');
 const inner=document.createElement('div');inner.className='billInner';
 const labels=document.createElement('div');labels.className='billLabels';
 for(const [k,name] of [['electric','Elektrība'],['management','Apsaimniekošana']]){
  const label=document.createElement('span');label.className='billLabel bill-'+k;
  const value=document.createElement('span');fields['bill_'+k]=value;if(k==='electric'){const icon=document.createElement('span');icon.textContent='⚡';icon.setAttribute('aria-hidden','true');label.append(icon);}label.append(value);label.setAttribute('aria-label',name);if(k==='management'){const sep=document.createElement('span');sep.className='billSeparator';sep.textContent='·';sep.setAttribute('aria-hidden','true');labels.append(sep);}labels.append(label);
 }
 const track=document.createElement('div');track.className='billTrack';track.setAttribute('aria-hidden','true');
 const electric=document.createElement('span');electric.className='billElectric';const management=document.createElement('span');management.className='billManagement';track.append(electric,management);
 fields.billPanel=panel;fields.billElectric=electric;fields.billManagement=management;inner.append(track,labels);panel.append(inner);return panel;
}
function renderBillHud(){
 if(!fields.billPanel)return;const b=latestHudBill();fields.billPanel.hidden=!b;if(!b)return;
 const sum=b.electric+b.management,p=sum>0?100*b.electric/sum:0;
 fields.billPanel.classList.toggle('billZero',sum===0);
 fields.bill_electric.textContent=billAmount.format(b.electric);fields.bill_management.textContent=billAmount.format(b.management);
 fields.billElectric.style.width=p+'%';fields.billManagement.style.width=(sum>0?100-p:0)+'%';
 const time=new Intl.DateTimeFormat('lv-LV',{timeZone:'Europe/Riga',dateStyle:'short',timeStyle:'short'}).format(b.at);
 const label='Šīs nedēļas rēķins: elektrība '+billAmount.format(b.electric)+' ('+Math.round(p)+'%), apsaimniekošana '+billAmount.format(b.management)+' ('+(sum>0?100-Math.round(p):0)+'%). Kopā '+billAmount.format(b.total)+'. Nolasīts: '+time;
 fields.billPanel.title=label;fields.billPanel.setAttribute('aria-label',label);
 fields.bill_electric.parentElement.setAttribute('aria-label','Elektrība '+billAmount.format(b.electric));fields.bill_management.parentElement.setAttribute('aria-label','Apsaimniekošana '+billAmount.format(b.management));
}
const dailyLimits=Object.freeze({fish:100,pizza:100,mine:100,hospitalCount:100,market:100});
function limitClass(k,n,waiting=false){if(waiting||!Object.hasOwn(dailyLimits,k)||!Number.isFinite(n))return '';const limit=dailyLimits[k];return n>=limit?'limit-done':n>=limit-10?'limit-near':'';}
let hudPercent=100,hudTheme="new-dark",hudLayout="three",hudRows=null;
let nunitoFace=null,nunitoLoading=null;
// Bundled SIL OFL font only; no external font service or game-server requests.
function loadHudNunito(){
 if(nunitoFace||nunitoLoading||typeof FontFace!=='function'||!document.fonts)return;
 nunitoLoading=Promise.resolve().then(async()=>{
  const response=await fetch(chrome.runtime.getURL('fonts/Nunito-Bold.ttf'));
  if(!response.ok)throw Error('Nunito unavailable');
  const face=new FontFace('AkvNunito',await response.arrayBuffer(),{weight:'700',style:'normal'});
  await face.load();
  if(akvRuntimeGuard.signal.aborted)return;
  document.fonts.add(face);nunitoFace=face;
  resizeHud();
 }).catch(()=>{}).finally(()=>{nunitoLoading=null;});
}
function applyHudTheme(value){
 hudTheme=value==="light"?"light":"new-dark";
 if(host)host.dataset.akvTheme=hudTheme;
 if(hudTheme==="new-dark")loadHudNunito();
}
// Move existing cells between rows; do not rebuild or reset statistics.
function applyHudLayout(value){
 hudLayout=value==='two'?'two':'three';
 if(!host||!hudRows)return;
 host.dataset.akvLayout=hudLayout;
 const {counts,income,finance}=hudRows;
 const two=hudLayout==='two';
 const totals=['earned','spent','savings','net'].map(k=>fields[k].parentElement);
 const other=fields.otherIncome.parentElement,bill=fields.billPanel;
 if(two){
  counts.append(...totals);
  income.append(other,bill);
 }else{
  finance.append(other,...totals,bill);
 }
 finance.hidden=two;
}
const HUD_MIN_FONT=11;
function hudFontFloor(natural,layoutWidth,theme,layout){
 if(layout!=='two')return 0;
 const base=theme==='light'?13:14;
 const zoom=layoutWidth>0?natural/layoutWidth:1;
 return HUD_MIN_FONT/(base*Math.max(0.01,zoom));
}
// The slider is relative to the measured game HUD (100% matches its outer width).
function hudScaleFor(naturalWidth,viewportWidth,percent,bounds,minScale=0){
 const requested=Number.isFinite(percent)?Math.max(60,Math.min(160,percent))/100:1;
 const natural=Math.max(1,naturalWidth);
 const left=bounds?.left??12;
 const available=Math.max(1,viewportWidth-left-12);
 const target=(bounds?.width??natural)*requested;
 return Math.min(Math.max(target,natural*minScale),available)/natural;
}
// offsetWidth is unzoomed layout pixels; DOMRect is in viewport CSS pixels.
// Remove our own current transform from DOMRect, keeping any ancestor zoom.
function hudNaturalWidth(el){
 const own=Number(/^scale\(([^)]+)\)$/.exec(el.style.transform)?.[1])||1;
 const rendered=el.getBoundingClientRect().width;
 return rendered>0&&own>0?rendered/own:Math.max(1,el.offsetWidth);
}
function hudEffectiveZoom(el){
 return el.offsetWidth>0?hudNaturalWidth(el)/el.offsetWidth:1;
}
function resizeHud(){
 if(!host?.isConnected||!show||!access()||!host.offsetWidth)return;
 const natural=hudNaturalWidth(host);
 const floor=hudFontFloor(natural,host.offsetWidth,hudTheme,hudLayout);
 const size=hudScaleFor(natural,innerWidth,hudPercent,hudBounds,floor);
 const transform='scale('+size+')';
 if(host.style.transform!==transform)host.style.transform=transform;
}
// The game's donation hint is a child of its coffee button. Watch only
// the rendered hint, not the permanently present button or its class.
function visibleHudHint(hint){
 if(!hint||!hint.isConnected||!hint.getClientRects().length)return false;
 if(hint.checkVisibility?.({opacityProperty:true,visibilityProperty:true,checkOpacity:true,checkVisibilityCSS:true})===false)return false;
 const style=getComputedStyle(hint);
 if(style.display==='none'||style.visibility!=='visible'||Number(style.opacity)<=0.01)return false;
 // Fallback for browsers without checkVisibility, including ancestor fades.
 if(typeof hint.checkVisibility!=='function'){
  for(let el=hint.parentElement;el;el=el.parentElement){
   const cs=getComputedStyle(el);
   if(cs.display==='none'||cs.visibility!=='visible'||Number(cs.opacity)<=0.01)return false;
  }
 }
 const r=hint.getBoundingClientRect();
 return r.width>1&&r.height>1&&r.right>0&&r.bottom>0&&r.left<innerWidth&&r.top<innerHeight;
}
function supportHintVisible(){
 return visibleHudHint(document.querySelector('#donatechip .donbub'));
}
// Only the game's own tooltip while hovering its top bar. Keep the HUD
// hidden through the tooltip's exit animation, but not for unrelated tips.
let activeTopbarTip=null;
function topbarTooltipVisible(){
 const bar=document.getElementById('topbar'),tip=document.getElementById('tip');
 if(!visibleHudHint(tip)){activeTopbarTip=null;return false;}
 const text=(tip.textContent||'').trim();
 if(!text){activeTopbarTip=null;return false;}
 if(bar?.matches(':hover')){activeTopbarTip={tip,text};return true;}
 if(activeTopbarTip?.tip===tip&&activeTopbarTip.text===text)return true;
 activeTopbarTip=null;return false;
}
function updateSupportHint(){
 if(!host?.isConnected||!akvRuntimeGuard.alive())return;
 const enabled=show&&access()&&document.visibilityState==='visible';
 const hoverHint=enabled&&topbarTooltipVisible();
 if(!enabled)activeTopbarTip=null;
 const hide=enabled&&(supportHintVisible()||hoverHint);
 if(hide){if(host.dataset.akvSupport!=='true')host.dataset.akvSupport='true';}
 else if(host.hasAttribute('data-akv-support'))delete host.dataset.akvSupport;
}
function buildHud(){
 host=document.createElement('div');
 host.id='akv-daily-hud';
 host.dataset.akvTheme=hudTheme;
 host.setAttribute('aria-label','Šodienas aktivitāšu statistika');
 host.style.cssText='all:initial;position:fixed;left:12px;top:56px;z-index:1000;pointer-events:none;width:max-content;transform-origin:top left;margin:0;padding:0;border:0;max-width:none;max-height:none;overflow:visible;background:transparent';
 const root=host.attachShadow({mode:'closed'});
 const css=document.createElement('style');
 css.textContent=`
  *{box-sizing:border-box}
  .panel{position:relative;display:flex;flex-direction:column;align-items:stretch;
   min-width:min(434px,calc(100vw - 24px));gap:3px;color:#f5efff;
   font:600 11.5px/1.2 'Segoe UI',system-ui,sans-serif;font-variant-numeric:tabular-nums}
  .panel{opacity:1;visibility:visible;transition:opacity 140ms ease,visibility 0s linear}
  :host([data-akv-support="true"]) .panel{opacity:0;visibility:hidden;transition:opacity 140ms ease,visibility 0s linear 140ms;pointer-events:none!important}
  :host([data-akv-support="true"]) .panel *{pointer-events:none!important}
  @media(prefers-reduced-motion:reduce){
   .panel,:host([data-akv-support="true"]) .panel{transition:none}
  }
  .row{display:flex;align-items:stretch;gap:4px;
   padding:4px;min-height:32px;background:#161428e8;border:1px solid #49445c99;border-radius:18px}
  .item,.billInner,.billLabels{display:flex;align-items:center;justify-content:center;gap:4px;white-space:nowrap}
  .item{border-radius:14px;background:#ffffff0b;padding:0 4px;min-height:22px;flex:1 0 auto}
  .counts .item{flex:1 1 0;min-width:max-content}
  .row[hidden]{display:none}
  .updateBadge{position:absolute;bottom:-5px;right:-5px;z-index:3;display:grid;place-items:center;width:18px;height:18px;border:1px solid #fff1a6;border-radius:50%;background:#ffcf56;color:#382600;font:900 13px/1 system-ui,sans-serif;text-decoration:none;box-shadow:0 1px 5px #0009;pointer-events:auto;cursor:pointer}
  .updateBadge[hidden]{display:none}
  .updateBadge:hover,.updateBadge:focus-visible{background:#ffe28c;outline:2px solid #fff2bb;outline-offset:1px}
  :host([data-akv-layout="two"]) .counts .item{flex:1 0 auto;min-width:auto}
  .income .item{gap:3px}
  .coin{width:.78em;height:.78em;flex:none;border-radius:50%;background:#ffcf56;border:1px solid #ffdf86;box-shadow:inset 0 0 0 1px #b8761d;display:grid;place-items:center}
  .coin::after{content:"";height:52%;width:18%;background:#a86a15;border-radius:1px}
  .income,.earned,.positive{color:#65df9c}
  .spent,.negative{color:#ff818a}
  .savings{color:#9ed4fc}
  .otherIncome{color:#d6cfe3}
  .limit-near{color:#f6d365}
  .limit-done{color:#f18a99}
  .billHud{display:flex;flex:1 0 auto;pointer-events:auto}
  :host([data-akv-market="true"]) .billHud{pointer-events:none}
  .billHud[hidden]{display:none}
  .billInner{position:relative;overflow:hidden;border-radius:14px;flex:auto;border:1px solid #66597c}
  .billLabels{position:relative;z-index:1;padding:0 6px;color:#e2d4f8}
  .bill-electric{color:#ffda77}
  .billTrack{position:absolute;inset:0;display:flex;background:#30283f}
  .billElectric{background:#65442c}
  .billManagement{background:#403459}
  :host([data-akv-theme="new-dark"]) .panel{color:#f2f5fa;font-family:"AkvNunito","Segoe UI",system-ui,sans-serif;font-size:14px;font-weight:700}
  :host([data-akv-theme="new-dark"]) .row{
   background:linear-gradient(180deg,rgba(39,44,58,.97) 0%,rgba(29,34,47,.97) 48%,rgba(21,25,37,.97) 100%);
   border-color:#707b8b9e;border-radius:11px;
   box-shadow:inset 0 1px 0 #ffffff17,0 1px 2px #090e1660;
  }
  :host([data-akv-theme="new-dark"]) .item{
   border-radius:7px;background:#11162255;
   box-shadow:inset 0 1px 0 #ffffff0f;
  }
  :host([data-akv-theme="new-dark"]) .otherIncome{color:#e0e6f0}
  :host([data-akv-theme="new-dark"]) .billInner{border-radius:8px;border-color:#626d819e}
  :host([data-akv-theme="new-dark"]) .billLabels{color:#eef2f8}
  :host([data-akv-theme="new-dark"]) .billTrack{background:#202535}
  :host([data-akv-theme="new-dark"]) .billElectric{background:#63492f}
  :host([data-akv-theme="new-dark"]) .billManagement{background:#30384d}
  :host([data-akv-theme="light"]) .panel{color:#2c1a10;font-size:13px;font-weight:700}
  :host([data-akv-theme="light"]) .row{
   background:
    repeating-linear-gradient(2deg,transparent 0px,transparent 3px,#814a2130 4px,transparent 5px,transparent 8px,#ffe4b52e 9px,transparent 10px),
    linear-gradient(180deg,#eac092 0%,#d7a16e 46%,#c88a50 100%);
   border-color:#694027;border-radius:10px;
   box-shadow:0 2px 0 #56351f,inset 0 0 0 1px #f7d3a6,inset 0 -3px 0 #a96d3c;
  }
  :host([data-akv-theme="light"]) .item{
   background:#f6dfbc;border-radius:7px;
   box-shadow:inset 0 1px 0 #fff0d6,inset 0 -1px 0 #b884514d;
  }
  :host([data-akv-theme="light"]) .income,:host([data-akv-theme="light"]) .earned,:host([data-akv-theme="light"]) .positive{color:#174b2b}
  :host([data-akv-theme="light"]) .spent,:host([data-akv-theme="light"]) .negative{color:#8c1831}
  :host([data-akv-theme="light"]) .savings{color:#184666}
  :host([data-akv-theme="light"]) .otherIncome{color:#2c1a10}
  :host([data-akv-theme="light"]) .limit-near{color:#503400;background:#ffdd79;border-radius:3px;padding:1px 2px}
  :host([data-akv-theme="light"]) .limit-done{color:#79183b;background:#f9c5d3;border-radius:3px;padding:1px 2px}
  :host([data-akv-theme="light"]) .billInner{border-color:#965e34;border-radius:7px;box-shadow:0 1px 0 #f7d6a780}
  :host([data-akv-theme="light"]) .billLabels{color:#2c1a10}
  :host([data-akv-theme="light"]) .bill-electric{color:#563400}
  :host([data-akv-theme="light"]) .billTrack{background:#f2d5b5}
  :host([data-akv-theme="light"]) .billElectric{background:#f4d395}
  :host([data-akv-theme="light"]) .billManagement{background:#f2d5b5}
  @media(max-width:540px){
   .panel{min-width:min(300px,calc(100vw - 24px))}
   .row{gap:3px;border-radius:14px}
  }
 `;
 const panel=document.createElement('div');
 panel.className='panel';
 function makeRow(name,items){
  const row=document.createElement('div');
  row.className='row '+name;
  row.setAttribute('aria-label',name==='counts'?'Šodienas aktivitātes':name==='income'?'Ienākumi pa darbiem':'Finanses un rēķini');
  for(const [key,icon,title] of items){
   const item=document.createElement('span');
   item.className='item '+key;
   item.setAttribute('aria-label',title);
   item.title=title;
   const symbol=document.createElement('span');
   symbol.textContent=icon;
   fields[key]=document.createElement('span');
   item.append(symbol,fields[key]);
   if(name==='income'||key==='otherIncome'){
    const coin=document.createElement('span');
    coin.className='coin';
    coin.setAttribute('aria-hidden','true');
    item.append(coin);
    item.setAttribute('aria-label',title+' monētās');
   }
   row.append(item);
  }
  panel.append(row);
  return row;
 }
 const counts=makeRow('counts',[
  ['fish','🐟','Noķertās zivis'],['pizza','🍕','Nodotās picas'],
  ['mine','⛏️','Pāršķeltie akmeņi'],['hospitalCount','🏥','Apstrādātie pacienti'],['market','🛒','Apkalpotie pircēji']
 ]);
 const income=makeRow('income',[
  ['fishIncome','🐟','Makšķerēšanas ienākumi'],['pizzaIncome','🍕','Picu samaksa ar dzeramnaudu'],
  ['mineIncome','⛏️','Raktuvju ienākumi'],['hospitalNet','🏥','Slimnīcas neto peļņa'],['marketIncome','🛒','Tirgus ienākumi']
 ]);
 const footer=makeRow('finance',[
  ['otherIncome','Citi:','Citi ienākumi'],
  ['earned','↑','Ienākumi'],['spent','↓','Izdevumi'],
  ['savings','🏦','Krājkonta izmaiņas'],['net','Σ','Dienas bilance']
 ]);
 footer.append(makeBillHud());
 const badge=document.createElement('a');badge.className='updateBadge';badge.hidden=true;badge.textContent='!';badge.href='https://github.com/audzeejs/akvarija-statistika#readme';badge.target='_blank';badge.rel='noopener noreferrer';
 for(const event of ['pointerdown','pointerup','click'])badge.addEventListener(event,e=>e.stopPropagation());
 fields.updateBadge=badge;panel.append(badge);renderUpdateBadge();
 hudRows={counts,income,finance:footer};
 applyHudLayout(hudLayout);
 root.append(css,panel);
 document.body.append(host);
 updateSupportHint();
}
function render(){
 if(!ready||akvRuntimeGuard.signal.aborted)return;
 if(!host)buildHud();
 if(!host.isConnected)document.body.append(host);host.style.setProperty('display',show&&access()?'block':'none',marketMode?'important':'');if(!show||!access())setMarketHud(false);const s=stats.day===day()?stats:empty();for(const k of ['fish','pizza','mine','hospitalCount','market','earned','spent','savings','net','fishIncome','pizzaIncome','mineIncome','hospitalNet','marketIncome','otherIncome']){const n=k==='net'?Number(s.earned||0)-Number(s.spent||0)+Number(s.walletEstimate||0):k==='savings'?Number(s.savedIn||0)-Number(s.savedOut||0):Number(s[k]||0);const text=((k==='net'||k==='savings')&&n>0?'+':'')+n.toLocaleString('lv-LV');const isHospital=k==='hospitalCount'||k==='hospitalNet';const waiting=isHospital&&!s.hospitalKnown;const estimate=k==='net'&&s.walletEstimate;
const shown=waiting?'0':estimate?'≈'+text:text;
if(k==='net'){
 fields.net.parentElement.children[0].textContent=estimate?'':'Σ';
 fields.net.parentElement.title=estimate?'Aptuvenā bilance ar maka starpību. Skatīt Finanses.':'Dienas bilance';
}
if(fields[k].textContent!==shown)fields[k].textContent=shown;
if(Object.hasOwn(dailyLimits,k)){
 const reached = k==='fish' && s.fishCapped===true;
 const status = reached ? 'limit-done' : limitClass(k,n,waiting);
 if(fields[k].className!==status)fields[k].className=status;
}
if(k==='net'||k==='hospitalNet')fields[k].className=n<0?'negative':n>0?'positive':'';if(isHospital){fields[k].style.opacity=waiting?'0.65':'';fields[k].parentElement.title=waiting?'Slimnīca: šodienas dati vēl nav saņemti':fields[k].parentElement.getAttribute('aria-label');}}fields.earned.parentElement.children[0].textContent=s.incomeMismatch?'↑*':'↑';renderBillHud();resizeHud();}
// Detect the market's own task text, not the general location name.
const marketMarker=/(?:gaidām\s+pircēju|pircēji\s*:\s*\d{1,3}\s*\/\s*100|rindā\s+vēl\s*\d{1,3})/iu;
function validMarketMarker(el){
 if(!el||host?.contains(el)||el.closest?.('script,style,input,textarea,[contenteditable=true],[role=log],[role=feed],[class*="chat" i],[id*="chat" i]'))return false;
 const text=el.textContent||'';
 if(text.length>240||!marketMarker.test(text)||!visible(el)||el.checkVisibility?.({opacityProperty:true,visibilityProperty:true})===false)return false;
 const r=el.getBoundingClientRect();
 return r.left>=-2&&r.left<=Math.min(400,innerWidth*.5)&&r.top>=-2&&r.top<=180&&r.width>0&&r.height>0&&r.height<=110;
}
function findMarketMarker(){
 if(validMarketMarker(marketMarkerEl))return marketMarkerEl;
 marketMarkerEl=null;
 const now=performance.now();if(now<nextMarketScan)return null;
 nextMarketScan=now+(financeSample?.kind==='tirgus'||marketMode?500:2500);
 const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let node,count=0;
 while((node=walker.nextNode())&&++count<=12000){
  if(!/(?:gaidām|pircēji|rindā)/iu.test(node.nodeValue||''))continue;
  for(let el=node.parentElement,i=0;el&&el!==document.body&&i<5;el=el.parentElement,i++)if(validMarketMarker(el))return marketMarkerEl=el;
 }
 return null;
}
// A manual, non-interactive popover can sit above the market overlay without
// touching game elements or intercepting clicks. Unsupported browsers use z-index.
function setMarketHud(active){
 if(!host)return;
 marketMode=active;
 if(active){
  host.dataset.akvMarket='true';
  // The game's body.inmarket child rule also matches our host. Override only our HUD.
  host.style.setProperty('display','block','important');
  host.style.setProperty('visibility','visible','important');
  host.style.setProperty('opacity','1','important');
  host.style.zIndex='2147483647';
  if(typeof host.showPopover==='function'){
   try{
    if(!host.hasAttribute('popover'))host.setAttribute('popover','manual');
    if(!host.matches(':popover-open'))host.showPopover();
   }catch{}
  }
 }else{
  if(host.hasAttribute('popover')){
   try{if(host.matches(':popover-open'))host.hidePopover();}catch{}
   host.removeAttribute('popover');
  }
  delete host.dataset.akvMarket;
  host.style.setProperty('display',show&&access()?'block':'none');
  host.style.setProperty('visibility','initial');
  host.style.setProperty('opacity','initial');
  host.style.zIndex='1000';
 }
}
function marketHudLayout(rememberedWidth){
 // Stay clear of the market's task card, result panel and chat.
 return {bottom:12,bounds:{left:12,width:rememberedWidth??undefined}};
}
// Match the actual rendered game HUD, including game zoom and changing digits.
function positionHud(){
 if(!host||!host.isConnected||!show||!access())return;
 hudBounds=null;
 if(gameHudEl&&validGameHud(gameHudEl)){
  const r=gameHudEl.getBoundingClientRect();
  lastGameHudWidth=r.width;
 }
 const market=document.body.classList?.contains('inmarket')===true||!!findMarketMarker();
 if(market){
  const layout=marketHudLayout(lastGameHudWidth);
  hudBounds=layout.bounds;
  setMarketHud(true);
  const zoom=hudEffectiveZoom(host);
  host.style.left=layout.bounds.left/zoom+'px';host.style.right='auto';
  host.style.top='auto';host.style.bottom=layout.bottom/zoom+'px';
  host.style.transformOrigin='bottom left';
  resizeHud();return;
 }
 setMarketHud(false);
 let left=12,top=56;
 if(gameHudEl&&validGameHud(gameHudEl)){
  const r=gameHudEl.getBoundingClientRect();
  left=Math.max(0,r.left);top=r.bottom+4;
  hudBounds={left,width:r.width};
 }else if(moneyEl&&validHudAnchor(moneyEl)){
  top=Math.max(56,Math.ceil(moneyEl.getBoundingClientRect().bottom+10));
 }
 const zoom=hudEffectiveZoom(host);
 const x=left/zoom+'px',y=top/zoom+'px';
 if(host.style.left!==x)host.style.left=x;
 if(host.style.top!==y)host.style.top=y;
 host.style.right='auto';host.style.bottom='auto';host.style.transformOrigin='top left';
 resizeHud();
}
function refreshDay(){if(!profile)return;const d=day();if(lastDay===d)return;lastDay=d;if(stats.day!==d){stats=empty();render();}akvRuntimeGuard.send({account:profile,type:'akvDailyGet'}).then(s=>{if(s?.account===profile&&s.day===day()){stats=s;render();}}).catch(()=>{});}
// Detect the top-left bar containing the game clock, wallet and bank/status or temperature.
const clockMarker=/(?:\d{1,2}:\d{2}|🕒|⏱️?|🕐|🕑)/u;
const moneyMarker=/💰\uFE0F?\s*\d/u;
const balanceMarker=/(?:🏦|🏛️?|⭐|🌟|🖼️?)/u;
const temperatureMarker=/[−-]?\d{1,2}\s*°(?:C)?/u;
function validGameHud(el){
 if(!el||!visible(el)||el.checkVisibility?.({opacityProperty:true,visibilityProperty:true})===false)return false;
 const r=el.getBoundingClientRect();
 // The native top bar has a stable DOM id; trust its measured geometry,
 // not its icon text (which can change with game themes and releases).
 if(el.id==='topbar')return r.width>0&&r.height>0&&r.right>0&&r.bottom>0&&r.left<innerWidth&&r.top<innerHeight;
 const text=el.textContent||'';
 if(text.length>350||!clockMarker.test(text)||!moneyMarker.test(text)||!(balanceMarker.test(text)||temperatureMarker.test(text)))return false;
 return r.left>=-2&&r.left<=48&&r.top>=-2&&r.top<=48&&r.width>=100&&r.width<=innerWidth+2&&r.height>0&&r.height<=120;
}
function validHudAnchor(el){if(!visible(el))return false;const r=el.getBoundingClientRect();return r.left>=-2&&r.left<Math.min(600,innerWidth*.7)&&r.top>=-2&&r.top<100&&r.width>0&&r.width<=260&&r.height>0&&r.height<=75&&/^💰\uFE0F?\s*\d/u.test((el.textContent||'').trim());}
function findGameHud(){
 const nativeBar=document.getElementById?.('topbar');
 if(validGameHud(nativeBar)){scanDelay=500;nextScan=0;return nativeBar;}
 // Leave the previous text-based detection as a fallback for older layouts.
 if(gameHudEl&&validGameHud(gameHudEl)){scanDelay=500;return gameHudEl;}
 if(moneyEl&&validHudAnchor(moneyEl)){
  for(let el=moneyEl.parentElement,i=0;el&&el!==document.body&&i<8;el=el.parentElement,i++)if(validGameHud(el)){scanDelay=500;return el;}
 }else moneyEl=null;
 const now=performance.now();
 if(now<nextScan)return null;
 nextScan=now+scanDelay;scanDelay=Math.min(scanDelay*2,5000);
 const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT),panels=new Set(),wallets=new Set();let node;
 while(node=walker.nextNode()){
  if(!node.nodeValue.includes('💰')&&!clockMarker.test(node.nodeValue)&&!balanceMarker.test(node.nodeValue))continue;
  for(let el=node.parentElement,i=0;el&&el!==document.body&&i<8;el=el.parentElement,i++){
   if(node.nodeValue.includes('💰')&&validHudAnchor(el))wallets.add(el);
   if(validGameHud(el)){panels.add(el);break;}
  }
 }
 const walletOptions=[...wallets].filter(el=>![...wallets].some(other=>other!==el&&el.contains(other)));
 if(walletOptions.length===1)moneyEl=walletOptions[0];
 // If nested matching wrappers exist, prefer the innermost complete bar.
 const options=[...panels].filter(el=>![...panels].some(other=>other!==el&&el.contains(other)));
 if(options.length!==1)return null;
 scanDelay=500;nextScan=0;return options[0];
}
const placeNames={hospital:'🏥 Slimnīca',park:'🌳 Parks',mine:'⛏️ Raktuves',pizzeria:'🍕 Picērija',bar:'Bārs',bowling:'Boulings',salon:'Salons',cinema:'Kino',tirgus:'Tirgus',kalns:'Kalns',games:'Spēles'};
function moneyContext(w){const location=w.kind==='home'?(w.mine===true?'🏠 Mājās':w.mine===false?'Ciemos':'Māja'):(w.kind?(Object.hasOwn(placeNames,w.kind)?placeNames[w.kind]:w.kind):'');return {location};}
function updateView(s){if(s?.account===profile&&s.day===day()){stats=s;render();}}
function resetBalance(notify=false,disconnected=false){needsBaseline=true;lastSent=null;balanceGeneration++;if(notify&&modeReady)akvRuntimeGuard.send({account:profile,type:'akvWsReset195',disconnected,day:day(),session:moneySession,focused:focused()}).catch(()=>{});}
// Every distinct authoritative pair is submitted once, not every social heartbeat.
function submitBalance(){
 if(!modeReady)return;
 const w=financeSample,f=focused(),d=day();
 if(mode==='auto'&&lastFocus!==null&&f!==lastFocus)resetBalance(!f);
 lastFocus=f;
 if(!w||w.inTransit||Date.now()-w.at>30000||!collecting())return;
 const key=JSON.stringify([d,w.funds,w.savings,w.account,f]);
 if(key===lastSent&&!needsBaseline)return;
 const rebaseline=needsBaseline;needsBaseline=false;lastSent=key;
 const generation=balanceGeneration;
 akvRuntimeGuard.send({type:'akvDailyBalance',wsVersion:195,balance:w.funds,bank:w.savings,account:w.account,day:d,session:moneySession,focused:f,rebaseline,observedAt:w.at,...moneyContext(w)}).then(s=>{
  if(s?.ignored && lease){lease.end=0;lease.next=0;heartbeat();}
  if(s?.error||!s?.balanceAccepted)throw Error(s?.error||'Nav atbildes');
  updateView(s);
 }).catch(()=>{if(generation===balanceGeneration)resetBalance(true);});
}
const financeChannel='akv-statistics-finance-v187';
akvRuntimeGuard.on(document,financeChannel,event=>{try{
 if(typeof event.detail!=='string'||event.detail.length>512)return;
 const v=JSON.parse(event.detail);
 if(v===null){const had=!!financeSample;financeSample=null;resetBalance(had,true);return;}
 if(!Number.isSafeInteger(v?.funds)||v.funds<0||!Number.isSafeInteger(v.at)||v.at<=0||v.at>Date.now()+1000)return;
 if(v.savings!==null&&(!Number.isSafeInteger(v.savings)||v.savings<0))return;
 if(v.kind!==null&&(typeof v.kind!=='string'||!/^[a-zA-Z0-9_-]{1,32}$/.test(v.kind)))return;
 const account=typeof v.account==='string'&&/^tw:\d{1,32}$/.test(v.account)?v.account:null;
 if(!account||profile!==account)return;
 if(financeSample&&financeSample.account!==account)resetBalance(true);
 financeSample={funds:v.funds,savings:v.savings,kind:v.kind,mine:v.mine===true?true:v.mine===false?false:null,inTransit:v.inTransit===true,account,at:v.at};

 submitBalance();
}catch{}});
akvRuntimeGuard.on(document,'akv-statistics-activity-v188',event=>{try{if(typeof event.detail!=='string'||event.detail.length>512)return;const a=JSON.parse(event.detail);
 if(a?.type==='disconnect'||a?.type==='identity'){
  lastHospitalSignature=null;
  const id=a.type==='identity'&&/^tw:\d{1,32}$/.test(a.id)?a.id:null;
  if(profile!==id){
   release();profile=id;stats=empty();billOwn=[];billCache=[];lastDay='';financeSample=null;resetBalance();render();
  }
  if(id){selectProfile();heartbeat();}
  return;
 }
 if(a?.type==='hospital'&&collecting()&&Number.isSafeInteger(a.at)){const signature=[day(),a.account,a.n,a.ok,a.net].join('|');if(a.coins!==null||signature!==lastHospitalSignature){lastHospitalSignature=signature;akvRuntimeGuard.send({account:profile,type:'akvHospital190',snapshot:{account:a.account,n:a.n,ok:a.ok,net:a.net,at:a.at},coins:a.coins,day:day(),session:moneySession,focused:focused()}).then(s=>{if(s?.error)throw Error(s.error);if(s?.account===profile&&s.day===day()){stats=s;render();}}).catch(()=>{lastHospitalSignature=null;});}}
 if(collecting()&&['fish','pizza','mine','minePay','market'].includes(a?.type)&&Number.isSafeInteger(a.coins)&&a.coins>=0&&a.coins<=1e9){
  submitBalance();
  akvRuntimeGuard.send({account:profile,type:'akvWsActivity189',kind:a.type,coins:a.coins,capped:a.type==='fish'&&a.capped===true,day:day(),session:moneySession,focused:focused(),observedAt:Date.now()}).then(s=>{if(s?.account===profile&&s.day===day()){stats=s;render();}}).catch(()=>{});
 }}catch{}});
async function selectProfile(){
 const id=profile;if(!id)return;
 try{
  const result=await akvRuntimeGuard.send({type:'profile199',account:id,focused:focused()});
  if(id!==profile||result.error||result.ignored||!access())return;
  updateView(result);
  const a='p/'+id+'/',b=await akvRuntimeGuard.read([a+BILLS_OWN,a+BILLS_CACHE]);
  if(profile!==id)return;
  billOwn=b[a+BILLS_OWN]||[];billCache=b[a+BILLS_CACHE]||[];render();
 }catch{}
}
akvRuntimeGuard.on(window,'focus',selectProfile);
// Sample only the active job. No game text leaves the content script.
const jobAt={park:'fish',pizzeria:'pizza',mine:'mine',tirgus:'market'};
const jobPattern={
 market:/(?:^|[^\p{L}])pircēji\s*:\s*(\d{1,3})\s*\/\s*(100)(?![\d])/iu,
 fish:/^[^\p{L}\d]*zivis\s*šodien\s*:?\s*(\d{1,5})(?!\d)(?:\s*\/\s*(\d{1,5}))?(?:\s*[✓✔✅·–-]|\s*dienas limits|$)/iu,
 pizza:/^[^\p{L}\d]*picas\s*šodien\s*:?\s*(\d{1,5})\s*\/\s*(\d{1,5})\s*$/iu,
 mine:/^[^\p{L}\d]*šodien\s*:?\s*(\d{1,5})\s*\/\s*(\d{1,5})\s*akmeņi(?!\p{L})/iu
};
function readJob(kind){
 const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
 let node,result=null;
 while(node=walker.nextNode()){
  if(!(kind==='market'?/pircēji/iu:/šodien/iu).test(node.data))continue;
  let el=node.parentElement;
  if(!el||host?.contains(el)||el.closest('script,style,input,textarea,[contenteditable=true],[role=log],[role=feed],[class*="chat" i],[id*="chat" i]'))continue;
  for(let i=0;el&&el!==document.body&&i<6;i++,el=el.parentElement){
   if(el.textContent.length>240)break;
   if(!el.getClientRects().length||el.checkVisibility?.({opacityProperty:true,visibilityProperty:true})===false)continue;
   const m=jobPattern[kind].exec(el.innerText?.replace(/\s+/g,' ').trim()||'');
   if(!m)continue;
   const n=Number(m[1]);
   if(n>10000||kind!=='fish'&&(!Number(m[2])||n>Number(m[2])))return null;
   if(result!==null&&result!==n)return null;
   result=n;break;
  }
 }
 return result;
}
let candidate='',since=0,submitted='',sampleDay=day(),blockedJob=null;
function sampleJob(){
 const d=day(),w=financeSample,kind=jobAt[w?.kind];
 if(sampleDay!==d){sampleDay=d;blockedJob=kind;submitted=candidate='';}
 if(!collecting()||!kind||w.inTransit||w.account!==profile){candidate='';return;}
 const count=readJob(kind);
 // A panel left open at midnight may still show yesterday's count.
 if(blockedJob===kind&&count>0)return;
 blockedJob=null;
 if(count===null){candidate='';return;}
 const key=[profile,d,kind,count].join('|');
 if(key!==candidate){candidate=key;since=Date.now();return;}
 if(!count||submitted===key||Date.now()-since<700)return;
 submitted=key;
 akvRuntimeGuard.send({type:'akvDayCount',account:profile,day:d,kind,count,focused:true,observedAt:Date.now()})
 .then(r=>{if(!r||r.error||r.ignored)throw Error();updateView(r);})
 .catch(()=>{if(submitted===key)submitted='';});
}

function poll(){
 if(!akvRuntimeGuard.alive())return;
 heartbeat();
 if(!access()){if(host){setMarketHud(false);host.style.setProperty('display','none','important');}return}
 try{
  refreshDay();
  sampleJob();
  submitBalance();
  if(access() && show && document.visibilityState==='visible'){
   gameHudEl=findGameHud();
   positionHud();
  }
 }catch(e){/* Never interfere with the game. */}}
chrome.storage.onChanged.addListener((changes,area)=>{if(area!=='local')return;let redraw=false;
 if(changes[UPDATE_KEY]){updateStatus=changes[UPDATE_KEY].newValue;renderUpdateBadge();}
 if(changes.akvTheme){applyHudTheme(changes.akvTheme.newValue);resizeHud();}
 if(changes.akvHudScale){hudPercent=changes.akvHudScale.newValue;resizeHud();}
 if(changes.akvHudLayout){applyHudLayout(changes.akvHudLayout.newValue);resizeHud();}
 if(changes.akvCloud1993){
  const before=access();cloud=changes.akvCloud1993.newValue;
  if(before!==access()){
   if(!access())release();
   resetBalance();lastHospitalSignature=null;stats=empty();billOwn=[];billCache=[];render();
   if(access()){selectProfile();document.dispatchEvent(new Event('akv-statistics-finance-ready-v187'));document.dispatchEvent(new Event('akv-statistics-activity-ready-v188'));poll()}
  }
 }
 if(!access())for(const k of [KEY,BILLS_OWN,BILLS_CACHE])delete changes['p/'+profile+'/'+k];
 
 for(const k of [KEY,BILLS_OWN,BILLS_CACHE])changes[k]=changes['p/'+profile+'/'+k];if(changes[SHOW]){show=changes[SHOW].newValue!==false;redraw=true;}if(changes[KEY]){stats=changes[KEY].newValue||empty();redraw=true;}if(changes[BILLS_OWN]){billOwn=changes[BILLS_OWN].newValue||[];redraw=true;}if(changes[BILLS_CACHE]){billCache=changes[BILLS_CACHE].newValue||[];redraw=true;}if(redraw)render();});
akvRuntimeGuard.read({[UPDATE_KEY]:null,akvCloud1993:null,akvHudScale:100,akvHudLayout:"three",akvTheme:"new-dark",[SHOW]:true,[MODE]:null,akvTrackHere:true}).then(s=>{updateStatus=s[UPDATE_KEY];hudPercent=s.akvHudScale;applyHudTheme(s.akvTheme);applyHudLayout(s.akvHudLayout);cloud=s.akvCloud1993;modeReady=true;show=s[SHOW]!==false;ready=true;render();document.dispatchEvent(new Event('akv-statistics-activity-ready-v188'));document.dispatchEvent(new Event('akv-statistics-finance-ready-v187'));poll();}).catch(()=>{ready=true;render();refreshDay();});
const pollTimer=setInterval(poll,1000);
// Poll the small, known DOM element to catch CSS-only fade animations.
const supportTimer=setInterval(updateSupportHint,200);
akvRuntimeGuard.signal.addEventListener('abort',()=>{
 clearInterval(pollTimer);
 clearInterval(supportTimer);
 lease=null;profile=null;cloud=null;financeSample=null;
 if(nunitoFace)try{document.fonts.delete(nunitoFace);}catch{}
 host?.remove();
},{once:true});
poll();akvRuntimeGuard.on(document,'visibilitychange',poll);akvRuntimeGuard.on(window,'focus',poll);akvRuntimeGuard.on(window,'blur',poll);akvRuntimeGuard.on(window,'resize',poll);
})();
