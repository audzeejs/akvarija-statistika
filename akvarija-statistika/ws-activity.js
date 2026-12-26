// Read-only allowlist for server-confirmed activity messages. Never send or store game traffic.
const akvWsActivity=(()=>{
 const nat=x=>Number.isSafeInteger(x)&&x>=0&&x<=1e9;
 const text=x=>typeof x==='string'&&x.length<=120&&x.trim().length>0;
 function parse(m){
  if(!m||typeof m!=='object')return null;
  if(m.t==='fishResult'&&m.kind==='fish'&&nat(m.coins)&&text(m.id)&&text(m.name))return {type:'fish',coins:m.coins,capped:m.capped===true};
  if(m.t==='marketPaid'&&nat(m.coins))return {type:'market',coins:m.coins};
  if(m.t==='mineFound'&&nat(m.coins)&&text(m.name))return {type:'mine',coins:m.coins};
  if(m.t==='welcome'&&typeof m.you?.playerId==='string'&&/^tw:\d{1,32}$/.test(m.you.playerId))return {type:'identity',id:m.you.playerId};
  if(['hospCase','hospRes'].includes(m.t)&&nat(m.day?.ok)&&nat(m.day?.n)&&m.day.ok<=m.day.n&&Number.isSafeInteger(m.day?.coins)&&Math.abs(m.day.coins)<=1e9){
   const coins=m.t==='hospRes'&&Number.isSafeInteger(m.coins)&&Math.abs(m.coins)<=1e9?m.coins:null;
   return {type:'hospital',n:m.day.n,ok:m.day.ok,net:m.day.coins,coins};
  }
  if(m.t!=='toast'||typeof m.message!=='string'||m.message.length>250)return null;
  const raw=m.message.normalize('NFC').trim();
  // Strip pictograms before matching the paid and unpaid pizza notifications.
  const plain=raw.replace(/[\p{So}\uFE0F\u200D]/gu,' ').replace(/\s+/gu,' ').trim();
  if(raw.startsWith('🍕')&&/^Galds\s+\d+\s+\(dienas limits\s*[-–—]\s*bez naudas\)(?=\s|[·.,!]|$)/iu.test(plain))return {type:'pizza',coins:0};
  let a;
  if(raw.startsWith('🍕')&&(a=plain.match(/^Galds\s+\d+\s*\+\s*(\d{1,9})(?=\s|[·.,!]|$)/iu))){
   const tip=plain.match(/\bdzeramnauda\s*\+\s*(\d{1,9})(?=\s|[·.,!]|$)/iu);
   if(/\bdzeramnauda\b/iu.test(plain)&&!tip)return null;
   const coins=Number(a[1])+(tip?Number(tip[1]):0);
   if(nat(coins)&&coins>0)return {type:'pizza',coins};
  }
  if((a=plain.match(/^Iznesi\s+(\d{1,9})\s+atradum(?:u|us|i)\s*:\s*\+\s*(\d{1,9})\s*[.!]?$/iu))&&nat(Number(a[1]))&&Number(a[1])>0&&nat(Number(a[2])))return {type:'minePay',n:Number(a[1]),coins:Number(a[2])};
  return null;
 }
 return {parse};
})();
