const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
const small=await p.evaluate(()=>{const bad=[];
 for(const el of document.querySelectorAll('.sec-toggle, .site-head .chip')){
  const cs=getComputedStyle(el);if(cs.display==='none'||cs.visibility==='hidden'||el.hidden)continue;
  const r=el.getBoundingClientRect();if(r.width<1||r.height<1)continue;
  if(r.width<44-0.5||r.height<44-0.5)bad.push((el.id||el.className)+' '+Math.round(r.width)+'x'+Math.round(r.height));}
 return bad;});
assert.deepEqual(small,[],'every section toggle and header chip is at least 44x44: '+small.slice(0,6).join(', '));
assert.deepEqual(errors,[]);console.log('PASS section toggles and header chips are 44x44 tap targets');});
