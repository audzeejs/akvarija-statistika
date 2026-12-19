// One cumulative correction per player/day, merged by max across browsers.
const correctionSource='akv_daily_gap_v1';
const activityKeys=['fish','pizza','mine'];
function applyDailyFloor(history,floors){
 for(const [d,counts] of Object.entries(trim(floors))){
  const t=history[d]??=row();
  for(const k of activityKeys)t[k]=Math.max(t[k],counts[k]);
 }
}
function reconcileDaily(snapshot,remote,floors){
 const sources=new Set([...Object.keys(snapshot),...Object.keys(remote)]);
 sources.delete(correctionSource);
 const gaps=mergeDays(snapshot[correctionSource],remote[correctionSource]);
 for(const [d,counts] of Object.entries(trim(floors))){
  for(const k of activityKeys){
   if(!counts[k])continue;
   let missing=counts[k];
   for(const id of sources)missing-=Math.max(snapshot[id]?.[d]?.[k]||0,remote[id]?.[d]?.[k]||0);
   if(missing>(gaps[d]?.[k]||0))(gaps[d]??=row())[k]=missing;
  }
 }
 if(Object.keys(gaps).length)snapshot[correctionSource]=gaps;
}
