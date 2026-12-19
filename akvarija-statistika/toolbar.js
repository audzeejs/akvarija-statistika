(()=>{
 if(!chrome.action)return;
 const paths=chrome.runtime.getManifest().icons;
 let gray,queue=Promise.resolve(),previous='',fault=false;
 async function grayscale(){
  const icons={};
  for(const [size,path] of Object.entries(paths)){
   const n=Number(size),ctx=new OffscreenCanvas(n,n).getContext('2d');
   const img=await createImageBitmap(await (await fetch(chrome.runtime.getURL(path))).blob());
   ctx.drawImage(img,0,0,n,n);img.close();
   const pixels=ctx.getImageData(0,0,n,n),d=pixels.data;
   for(let i=0;i<d.length;i+=4){
    const l=48+.72*(d[i]*.213+d[i+1]*.715+d[i+2]*.072);
    d[i]=d[i+1]=d[i+2]=l;
   }
   icons[size]=pixels;
  }
  return icons;
 }
 async function paint(){
  const state=await chrome.storage.local.get([ACTIVE,CLOUD]);
  const c=state[CLOUD]||{},id=state[ACTIVE];
  let reason='';
  if(c.pending)reason='Gaida Twitch apstiprinājumu';
  else if(c.text==='Konti nesakrīt'||(c.id&&id&&c.id!==id))reason='Spēles un Twitch konti nesakrīt';
  else if(!allowed(c,id))reason='Pieslēdzies ar Twitch';
  else if(fault||self.navigator.onLine===false)reason='Nav savienojuma ar serveri';
  else if(c.text!=='Sinhronizēts')reason=c.text||'Pārbauda savienojumu';
  else if(!c.last||Date.now()-c.last>180000)reason='Gaida savienojuma pārbaudi';
  const label=reason||'Savienots ar Twitch · Dati sinhronizēti';
  if(previous===label)return;
  if(reason&&!gray)gray=await grayscale();
  await chrome.action.setIcon(reason?{imageData:gray}:{path:paths});
  await chrome.action.setTitle({title:'Akvārija statistika · '+label});
  previous=label;
 }
 function refresh(){queue=queue.then(paint).catch(()=>{previous=''});return queue}
 self.toolbarFault=()=>{fault=true;refresh()};
 chrome.storage.onChanged.addListener((changes,area)=>{
  if(area!=='local'||!(changes[CLOUD]||changes[ACTIVE]))return;
  if(changes[CLOUD])fault=false;
  refresh();
 });
 async function check(){
  await refresh();
  const c=await readCloud();
  if(c.id&&c.login)await synchronize();
  await refresh();
 }
 chrome.runtime.onInstalled.addListener(check);
 chrome.runtime.onStartup.addListener(check);
 self.addEventListener('offline',self.toolbarFault);
 self.addEventListener('online',check);
 chrome.alarms.onAlarm.addListener(a=>{if(a.name==='daily1992')refresh()});
 refresh();
})();
