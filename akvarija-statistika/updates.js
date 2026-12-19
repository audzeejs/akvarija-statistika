const releasePage='https://akvastats.vps.webdock.cloud/akvarijs/';
const updateButton=document.getElementById('availableUpdate');
function isNewer(candidate,installed){
 const valid=/^\d{1,5}(?:\.\d{1,5}){0,3}$/;
 if(!valid.test(candidate)||!valid.test(installed))return false;
 const a=candidate.split('.').map(Number),b=installed.split('.').map(Number);
 for(let i=0;i<4;i++){
  const diff=(a[i]||0)-(b[i]||0);
  if(diff)return diff>0;
 }
 return false;
}
updateButton.onclick=()=>chrome.tabs.create({url:releasePage});
(async()=>{
 const r=await fetch(releasePage+'version.json',{credentials:'omit',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(3500)});
 if(!r.ok)return;
 const {version}=await r.json();
 if(typeof version!=='string'||!isNewer(version,chrome.runtime.getManifest().version))return;
 updateButton.textContent='Pieejams atjauninājums '+version+' ↗';
 updateButton.hidden=false;
})().catch(()=>{});
