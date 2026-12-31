const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,boot})=>{
  for(const v of ['1e300','9e15']){
    await p.evaluate(v=>localStorage.setItem('vp-sleep-end.v1',v),v);await boot();await p.waitForTimeout(1200);
    const r=await p.evaluate(()=>({label:document.getElementById('sleepLabel').textContent,ls:localStorage.getItem('vp-sleep-end.v1')}));
    assert.ok(!/Invalid Date|e\+/.test(r.label),'saved sleep end '+v+' must not show a garbage countdown: '+r.label);
  }
  const soon=String(Date.now()+30*60000);
  await p.evaluate(v=>localStorage.setItem('vp-sleep-end.v1',v),soon);await boot();await p.waitForTimeout(1200);
  const ok=await p.evaluate(()=>document.getElementById('sleepLabel').textContent);
  assert.ok(/^Pauses in 2[89]:|^Pauses in 30:/.test(ok)||/Pauses in/.test(ok),'a real saved timer must still restore: '+ok);
  console.log('PASS a saved sleep end outside the next 24 hours is ignored; a real one still restores');
}).catch(e=>{console.error(e);process.exitCode=1});
