// Keep the full-width table as the single source of formatted values.
function updateReport(body, kind) {
 const table=body.closest('table'), wrap=table.parentElement;
 wrap.dataset.report=kind;
 let panel=wrap.querySelector('.records');
 if(!panel){
  panel=document.createElement('div');
  panel.className='records';
  wrap.append(panel);
 }
 const opened=new Set(Array.from(panel.querySelectorAll('details[open]'),el=>el.dataset.key));
 const part=(tag,text='',cls='')=>{
  const el=document.createElement(tag);
  el.textContent=text;el.className=cls;return el;
 };
 const content=document.createDocumentFragment();
 const rows=Array.from(body.rows);
 if(!rows.length||rows[0].cells.length===1){
  const msg=rows.length?rows[0].textContent:kind==='devices'?'Vēl nav ierīču datu.':'Vēl nav ierakstu.';
  content.append(part('div',msg,'no-data'));
 }else{
  const columns={
   history:['Datums','Ienākumi','Izdevumi','Bilance'],
   bills:['Nolasījums','Elektrība','Kopā'],
   devices:['Ierīce','Skaits','Stāvoklis','Izmaksas']
  };
  if(columns[kind]){
   const head=part('div','','record-line caption');
   for(const name of columns[kind])head.append(part('span',name));
   content.append(head);
  }
  for(const tr of rows){
   const cells=Array.from(tr.cells),v=cells.map(c=>c.textContent);
   if(kind==='devices'){
    const line=part('div','','record-line');
    const on=v[2]==='⚡';
    line.append(part('span',v[0]),part('span',v[1]),part('span',on?'⚡ Jā':'—',on?'power':''),part('b',v[3]));
    content.append(line);continue;
   }
   const item=part('details'),line=part('summary','','record-line'),info=part('div','','record-info');
   item.dataset.key=kind==='journal'?JSON.stringify(v):v[0];
   item.open=opened.has(item.dataset.key);
   const pair=(label,value,cls='')=>info.append(part('span',label),part('b',value,cls));
   const arrow=part('span','›','toggle-mark');
   arrow.setAttribute('aria-hidden','true');
   if(kind==='history'){
    const [y,m,d]=v[0].split('-');
    const date=part('span',d+'.'+m+'.');
    date.title=v[0];
    line.append(date,part('span',v[6],'gain'),part('span',v[7],'cost'),part('b',v[16],cells[16].className));
    pair('Datums',d+'.'+m+'.'+y+'.');
    info.append(part('div','Aktivitāte','subhead'),part('div','Skaits / ienākumi','subhead'));
    ['🐟 Zivis','🍕 Picas','⛏️ Akmeņi','🏥 Pacienti','🛒 Pircēji'].forEach((label,i)=>pair(label,v[i+1]+' / '+v[i+10]));
    pair('Citi ienākumi',v[15]);pair('Iemaksāts krājkontā',v[8]);pair('Izņemts no krājkonta',v[9]);
   }else if(kind==='journal'){
    const label=part('span',v[4]);
    if(v[7]!=='—')label.append(part('small',v[7],'power'));
    line.append(label,part('span',v[0].slice(0,8),'clock'),part('b',v[3],cells[3].className));
    pair('Atlikums pirms',v[1]);pair('Atlikums pēc',v[2]);pair('Precīzs laiks',v[0]);pair('Ierīce',v[5]);info.lastChild.title=cells[5].title;pair('Cilne',v[6]);
   }else{
    line.append(part('span',v[0]),part('span',v[2],'power'),part('b',v[3]));
    pair('Apsaimniekošana',v[1]);pair('Elektrības izmaiņa',v[4]);
   }
   line.append(arrow);item.append(line,info);content.append(item);
  }
 }
 panel.replaceChildren(content);
}

function watchProfile(handler){
 let active;
 const loaded=chrome.storage.local.get('akvActive199').then(x=>active=x.akvActive199);
 chrome.storage.onChanged.addListener(async (changes,area)=>{
  if(area!=='local')return;
  if(changes.akvActive199){location.reload();return}
  await loaded;
  const prefix='p/'+active+'/',filtered={};
  for(const [k,v] of Object.entries(changes))if(k.startsWith(prefix))filtered[k.slice(prefix.length)]=v;
  if(Object.keys(filtered).length)handler(filtered,area);
 });
}

let accessTimer;
async function reportAccess(){
 const state=await chrome.storage.local.get(['akvCloud1993','akvActive199']);
 const c=state.akvCloud1993;
 if(!c?.login||c.id!==state.akvActive199||!(Date.now()<c.until)){
  document.body.textContent='Pieslēdzies ar Twitch paplašinājuma izvēlnē.';
  return;
 }
 clearTimeout(accessTimer);
 accessTimer=setTimeout(reportAccess,c.until-Date.now()+20);
}
reportAccess();
chrome.storage.onChanged.addListener((c,a)=>{
 if(a==='local'&&c.akvCloud1993){
  if(!c.akvCloud1993.oldValue?.login&&c.akvCloud1993.newValue?.login)location.reload();
  else reportAccess();
 }
});
