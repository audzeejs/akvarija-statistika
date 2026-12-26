// Old journal categories are retained for pre-v1.93 entries. New job income
// is derived from cumulative server receipts, not from observed wallet deltas.
const incomeFields=['fishIncome','pizzaIncome','mineIncome','marketIncome','otherIncome'];
function incomeCategory(e){
 if(e.kind!=='earned'||!Number.isSafeInteger(e.delta)||e.delta<=0)return null;
 if(e.wsMode===true)return 'otherIncome'; // new receipts are counted in device snapshots
 if(e.wsConfirmed===true&&e.activity==='Slimnīcas reģistratūra')return 'hospitalGross';
 if(e.pizzaPaid===true)return 'pizzaIncome';
 const a=String(e.activity||'').trim();
 if(a==='Makšķerēšana')return 'fishIncome';
 if(a==='Kalšana'||a===akvMineIncome.label||(!a&&akvMineIncome.isLocation(e.location)))return 'mineIncome';
 return 'otherIncome';
}
function groupIncome(entries){
 const groups=new Map(),seen=new Set();
 for(const e of entries){
  const category=incomeCategory(e);if(!category||seen.has(e.id))continue;seen.add(e.id);

  const key=e.device+'|'+e.day;let g=groups.get(key);
  if(!g){g={device:e.device,day:e.day,total:0,fishIncome:0,pizzaIncome:0,mineIncome:0,hospitalGross:0,marketIncome:0};groups.set(key,g);}
  g.total+=e.delta;if(category!=='otherIncome')g[category]+=e.delta;
 }
 return groups;
}
function incomeBreakdown(history,records,groups){
 for(const r of Object.values(history)){r.fishIncome=0;r.pizzaIncome=0;r.mineIncome=0;r.marketIncome=0;r.otherIncome=r.earned;r.incomeMismatch=false;}
 for(const [device,days] of Object.entries(records))for(const [d,rec] of Object.entries(days)){
  const r=history[d];if(!r)continue;
  const g=groups.get(device+'|'+d);const usable=g&&g.total<=rec.earned;
  if(g&&!usable)r.incomeMismatch=true;
  let attributed=0;
  for(const [k,w] of [['fishIncome','wsFishIncome'],['pizzaIncome','wsPizzaIncome'],['mineIncome','wsMineIncome'],['marketIncome','wsMarketIncome']]){
   const v=(usable?g[k]:0)+(rec[w]||0);r[k]+=v;attributed+=v;
  }
  attributed+=(usable?g.hospitalGross:0)+(rec.wsHospitalGross||0);
  if(attributed>rec.earned)r.incomeMismatch=true;
  r.otherIncome-=Math.min(rec.earned,attributed);
 }
 return history;
}
