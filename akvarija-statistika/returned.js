if(location.pathname==='/auth/'&&!location.search){
 const mask=document.createElement('style');
 mask.textContent='html{background:#161528}body{visibility:hidden}';
 document.documentElement.append(mask);
 setTimeout(()=>mask.remove(),3500);
 document.addEventListener('DOMContentLoaded',async()=>{
  try{
   if(document.querySelector('a[href="/auth/logout"]'))
    await chrome.runtime.sendMessage({cloud:'returned'});
  }finally{mask.remove()}
 },{once:true});
}
