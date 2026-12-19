// Shared by the two isolated game scripts. A stale tab cannot reconnect itself.
const akvRuntimeGuard=(()=>{
 const controller=new AbortController();
 const {signal}=controller;
 function alive(){
  if(signal.aborted)return false;
  try{if(chrome.runtime?.id)return true;}catch{}
  controller.abort();
  return false;
 }
 async function call(fn){
  if(!alive())throw Error('Extension context invalidated');
  try{return await fn();}
  catch(err){
   if(/extension context invalidated/i.test(String(err)))controller.abort();
   else alive();
   throw err;
  }
 }
 return {
  alive,signal,
  on(target,type,fn){target.addEventListener(type,fn,{signal});},
  send:msg=>call(()=>chrome.runtime.sendMessage(msg)),
  read:keys=>call(()=>chrome.storage.local.get(keys))
 };
})();
