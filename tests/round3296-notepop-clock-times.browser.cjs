const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p})=>{
  await p.waitForFunction(()=>typeof window.__vpNoteParse3296==='function');
  const out=await p.evaluate(()=>({
    bad:__vpNoteParse3296('Check 1:75 here\nand 5:99 too\nand 1:61:00').map(e=>e.t),
    good:__vpNoteParse3296('Intro 0:30\nKey point 2:05\nLong 1:02:03').map(e=>e.t)
  }));
  assert.deepEqual(out.bad,[],'impossible clock readings must not become pop-up times: '+JSON.stringify(out.bad));
  assert.deepEqual(out.good,[30,125,3723]);
  console.log('PASS note pop-ups only use real clock times (seconds and minutes under 60)');
}).catch(e=>{console.error(e);process.exitCode=1});
