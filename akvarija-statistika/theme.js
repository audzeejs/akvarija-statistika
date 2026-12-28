// The appearance preference is local to this browser, independent of player data.
(()=>{
 'use strict';
 const key='akvTheme',select=document.getElementById('akvTheme');
 // Preserve light; map the retired dark option and missing values to the current dark theme.
 const valid=value=>value==='light'?'light':'new-dark';
 let revision=0;
 function apply(value){
  const theme=valid(value);
  document.documentElement.dataset.akvTheme=theme;
  if(select)select.value=theme;
 }
 chrome.storage.onChanged.addListener((changes,area)=>{
  if(area==='local'&&Object.hasOwn(changes,key)){revision++;apply(changes[key].newValue);}
 });
 const initial=revision;
 chrome.storage.local.get(key).then(s=>{if(revision===initial)apply(s[key]);}).catch(()=>{});
 if(select)select.addEventListener('change',async()=>{
  ++revision;
  try{await chrome.storage.local.set({[key]:valid(select.value)});}
  catch{try{apply((await chrome.storage.local.get(key))[key]);}catch{apply('new-dark');}}
 });
})();
