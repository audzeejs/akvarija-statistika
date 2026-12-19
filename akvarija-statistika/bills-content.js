(function(){
 let lastKey='',lastSent=0,inflight=false,pending=null;
 async function save(data){if(inflight){if(!pending||data.source==='server')pending=data;return;}const key=JSON.stringify(data),now=Date.now();if(key===lastKey&&now-lastSent<240000)return;inflight=true;
 try{const res=await akvRuntimeGuard.send({account:data.account,focused:document.hasFocus()&&document.visibilityState==='visible',type:'akvBillsObserve',data});if(!res||res.error)throw Error(res?.error||'Nav atbildes');if(res.ignored)return;lastKey=key;lastSent=now;}catch{}finally{inflight=false;if(pending){const p=pending;pending=null;save(p);}}}
 akvRuntimeGuard.on(document,'akv-statistics-bills-v176',ev=>{let data;try{if(typeof ev.detail!=='string'||ev.detail.length>100000)return;data=JSON.parse(ev.detail);}catch{return;}
 if(data?.status==='unknown-format'){akvRuntimeGuard.send({account:data.account,focused:document.hasFocus()&&document.visibilityState==='visible',type:'akvBillsWireStatus',status:'unknown-format'}).catch(()=>{});return;}
 if(data?.source!=='server'||!['management','electric','total'].every(k=>typeof data[k]==='number'&&Number.isFinite(data[k])))return;save(data);});
 document.dispatchEvent(new Event('akv-statistics-bills-ready-v176'));
})();
