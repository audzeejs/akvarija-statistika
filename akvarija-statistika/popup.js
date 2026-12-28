const views={history:{title:'Statistika',file:'history.html'},journal:{title:'Finanses',file:'journal.html'},bills:{title:'Rēķini',file:'bills.html'}};
const el=id=>document.getElementById(id),report=el('report');
const sections = [...Object.keys(views), 'settings'];
let current;
function navigate(page) {
  if (page === current) return;
  current = page;
  const view = views[page];
  for (const id of sections) el(id).setAttribute('aria-pressed', String(id === page));
  el('settingsView').hidden = !!view;
  el('reportView').hidden = !view;
  el('full').hidden = !view;
  report.title = view?.title || '';
  report.src = view ? chrome.runtime.getURL(view.file) + '?compact=1' : 'about:blank';
}
for (const id of sections) el(id).addEventListener('click', () => navigate(id));
el('full').addEventListener('click', () => {
  if (views[current]) chrome.tabs.create({url:chrome.runtime.getURL(views[current].file)});
});

const status=el('status'),main=document.querySelector('main');
let timer,revision=0;
async function draw(){
 const rev=++revision;
 const local=await chrome.storage.local.get(['akvActive199','akvCloud1993','akvDailyVisible','akvHudScale','akvHudLayout']);
 if(rev!==revision)return;
 const c=local.akvCloud1993||{},id=local.akvActive199;
 const open=!!(id&&id===c.id&&c.login&&Date.now()<c.until);
 el('adminPanel').hidden=!(open&&c.admin===true);
 el('dataPanel').hidden=!(open&&c.canErase===true);
 main.hidden=!open;el('gate').hidden=open;el('sync').hidden=!open;
 clearTimeout(timer);
 if(!open){
  report.src='about:blank';current=null;el('full').hidden=true;
  const mismatch=c.text==='Konti nesakrīt'||(id&&c.id&&id!==c.id);
  status.textContent=c.erased?c.text:mismatch?'Spēles un Twitch konti nesakrīt':c.pending?'Gaida Twitch apstiprinājumu':'Nav savienojuma ar Twitch · Dati netiek sinhronizēti';
  status.className='red';return;
 }
 timer=setTimeout(draw,Math.max(1,c.until-Date.now()+10));
 el('dailyVisible').checked=local.akvDailyVisible!==false;el('dailyVisible').disabled=false;
 showHudSize(local.akvHudScale);
 showHudLayout(local.akvHudLayout);
 if(!current)navigate('history');
 el('who').textContent='●  '+c.login;
 const date=c.last?new Date(c.last).toLocaleString('lv-LV',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}):'';
 el('when').textContent=date?'Pēdējā sinhronizācija · '+date:'Gaida pirmo sinhronizāciju';
 const ok=c.text==='Sinhronizēts';
 status.className=ok?'green':'amber';
 status.textContent=ok?'● '+c.login+' · Sinhronizēts '+date:'● '+c.text;
 const s=await chrome.runtime.sendMessage({type:'akvSyncInfo'});
 if(rev===revision)el('legacy').hidden=s?.pending!==true;
}
async function send(m){
 try{
  const result=await chrome.runtime.sendMessage(m);
  if(result?.error)throw Error(result.error);
  await draw();
 }catch(e){status.textContent=e.message}
}
el('claim').onclick=async()=>{const account=(await chrome.storage.local.get('akvActive199')).akvActive199;if(confirm('Piesaistīt šim kontam visu iepriekšējo vēsturi?'))send({type:'claim199',account})};
const layoutSelect=el('hudLayout');
function showHudLayout(value){
 layoutSelect.value=value==='two'?'two':'three';
 el('hudLayoutNote').hidden=layoutSelect.value!=='two';
}
layoutSelect.onchange=()=>{
 showHudLayout(layoutSelect.value);
 chrome.storage.local.set({akvHudLayout:layoutSelect.value});
};
const slider=el('hudScale');
function showHudSize(value){
 slider.value=Number.isFinite(value)?value:100;
 el('hudPercent').textContent=slider.value+' %';
 slider.setAttribute('aria-valuetext',slider.value+' %');
 el('hudReset').disabled=slider.value==='100';
}
function saveHudSize(n){
 showHudSize(n);
 chrome.storage.local.set({akvHudScale:Number(slider.value)});
}
slider.oninput=()=>saveHudSize(Number(slider.value));
el('hudReset').onclick=()=>saveHudSize(100);
el('dailyVisible').onchange=()=>chrome.storage.local.set({akvDailyVisible:el('dailyVisible').checked});
for(const k of ['connect','logout','sync'])el(k).onclick=()=>send({cloud:k});
chrome.storage.onChanged.addListener((c,a)=>{if(a!=='local')return;if(c.akvHudLayout)showHudLayout(c.akvHudLayout.newValue);if(c.akvCloud1993||c.akvActive199)draw()});
draw();
chrome.storage.local.get('akvCloud1993').then(s=>{if(s.akvCloud1993?.id||s.akvCloud1993?.pending)send({cloud:'sync'})});
el('admin').onclick=()=>chrome.tabs.create({url:'https://akvastats.vps.webdock.cloud/auth/admin'});

el('erase').onclick=async()=>{
 if(!confirm('Neatgriezeniski dzēst Akvārija statistikas datus un atvienot visas ierīces?'))return;
 el('erase').disabled=true;
 try{await send({cloud:'erase'})}finally{el('erase').disabled=false}
};
