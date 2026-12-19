// Legacy journal classification only. No live activity inference.
const akvMineIncome=(()=>{
 const clean=s=>String(s||'').normalize('NFC').replace(/\s+/gu,' ').trim();
 const isLocation=s=>/^(?:[\p{So}\uFE0F\u200D\s]*)(?:(?:rūdas|akmeņu)\s+)?raktuv(?:es|ēs|e|ē)$/iu.test(clean(s));
 return {isLocation,label:'Raktuvju samaksa'};
})();
