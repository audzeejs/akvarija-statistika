(()=>{
 const KEY='akvUpdateStatusV1';
 const releasePage='https://github.com/audzeejs/akvarija-statistika#readme';
 const updateButton=document.getElementById('availableUpdate');
 const installed=chrome.runtime.getManifest().version;
 function render(status){
  const version=status?.installed===installed&&status.available===true?status.version:null;
  updateButton.hidden=!version;
  if(version)updateButton.textContent='Pieejams atjauninājums '+version+' ↗';
 }
 updateButton.onclick=()=>chrome.tabs.create({url:releasePage});
 chrome.storage.onChanged.addListener((changes,area)=>{if(area==='local'&&changes[KEY])render(changes[KEY].newValue);});
 chrome.storage.local.get(KEY).then(s=>render(s[KEY])).catch(()=>{});
 chrome.runtime.sendMessage({type:'akvUpdateCheck'}).then(render).catch(()=>{});
})();
