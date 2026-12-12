const assert=require('node:assert/strict');
const keys=require('/tmp/tkeys6096.json');
require('./round538-harness.cjs')(async({p})=>{
  await p.evaluate(l=>window.__vpSetLangOnce(l),'hi');
  await p.waitForTimeout(1500);
  const miss=await p.evaluate(ks=>{const out=[];for(const k of ks){let v;try{v=window.T(k);}catch(e){v=k;}if(v===k)out.push(k);}return out;},keys);
  console.log('missing count',miss.length);
  console.log(JSON.stringify(miss,null,0));
});
