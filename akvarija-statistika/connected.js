const el=s=>document.querySelector(s);
let done=false;
function render(c){
 if(done||!c)return;
 if(!c.login||Date.now()>=c.until){
  if(!c.pending||c.text!=='Gaida Twitch apstiprinājumu'){
   el('h1').textContent=c.text||'Savienojums nav izveidots';
   el('p').textContent='Aizver šo logu un mēģini vēlreiz paplašinājumā.';
  }
  return;
 }
 done=true;
 for(const item of document.querySelectorAll('[hidden]'))item.hidden=false;
 el('h1').textContent='Savienojums izveidots!';
 el('p').textContent='Tavs Twitch konts ir veiksmīgi pievienots Akvārija statistikai.';
 el('strong').textContent=c.login;
 const footer=el('footer');
 footer.textContent='Logs aizvērsies pēc 3 sekundēm.';
 setTimeout(()=>footer.textContent='Logs aizvērsies pēc 2 sekundēm.',1000);
 setTimeout(()=>footer.textContent='Logs aizvērsies pēc 1 sekundes.',2000);
 setTimeout(async()=>{
  footer.textContent='Vari aizvērt šo logu.';
  const tab=await chrome.tabs.getCurrent();
  if(tab)await chrome.tabs.remove(tab.id);
 },3000);
}
chrome.storage.onChanged.addListener((changes,area)=>{
 if(area==='local')render(changes.akvCloud1993?.newValue);
});
chrome.storage.local.get('akvCloud1993').then(s=>render(s.akvCloud1993));
