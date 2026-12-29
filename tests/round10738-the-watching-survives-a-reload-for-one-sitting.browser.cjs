// Round 10738 (w12): the Break reminder promises "a rest after this much active watching", and the watching that
// counts toward it lived only in the page - a reload threw it away and the count started again from zero with no word.
// The count now rides a store of its own for one sitting: a reload within ten minutes keeps what was watched, and a
// return after that starts fresh, because the rest that was owed belonged to that sitting and not to the day.
const assert=require('node:assert/strict');
require('./round445-harness.cjs')(async({p,boot,pick,files})=>{
  const drive=ticks=>p.evaluate(n=>{
    const real=Date.now; let t=real(); Date.now=()=>t;
    try{ for(let i=0;i<n;i++){ t+=5000; window.__vpBreakTick(); } } finally { Date.now=real; }
    const c=document.getElementById('vpBreak');
    return {up:!!c, h3:c?c.querySelector('h3').textContent:null};
  },ticks);
  const start=async()=>{
    await p.waitForFunction(()=>window.__vpMainOk325&&window.__vpLocalQueue443,null,{timeout:60000});
    await pick([files[0]]);
    await p.locator('#lpVideo').evaluate(v=>{v.volume=0;return v.play();});
    await p.waitForTimeout(500);
  };
  const store=()=>p.evaluate(()=>localStorage.getItem('vp-breakwatch.v1'));

  await boot();
  await p.evaluate(()=>{
    const pr=JSON.parse(localStorage.getItem('vp-prefs.v1')||'{}');
    pr.eyeRest=0;
    localStorage.setItem('vp-prefs.v1',JSON.stringify(pr));
    localStorage.setItem('vp-break.v1','15');
  });
  await p.reload({waitUntil:'domcontentloaded'});
  await start();

  const twelve=await drive(144);
  assert.equal(twelve.up,false,'twelve minutes of watching against fifteen raises nothing: '+JSON.stringify(twelve));
  const saved=await store();

  // the stamp the page wrote came from the stubbed clock; make it the real one before the reload
  await p.evaluate(()=>{
    const w=JSON.parse(localStorage.getItem('vp-breakwatch.v1')||'null');
    if(w) localStorage.setItem('vp-breakwatch.v1',JSON.stringify({sec:w.sec,at:Date.now()}));
  });
  await p.reload({waitUntil:'domcontentloaded'});
  await start();
  const four=await drive(48);
  assert.equal(four.up,true,'four minutes more, after a reload, is the fifteen the person already watched: '+JSON.stringify(four));
  assert.match(four.h3,/Time for a short break\?/,'with its own words: '+four.h3);
  assert.ok(saved,'and the watching was written down as it happened, so the reload had something to carry');

  // and a return long after the sitting has ended starts fresh rather than carrying stale watching
  await p.evaluate(()=>{
    localStorage.setItem('vp-break.v1','15');
    localStorage.setItem('vp-breakwatch.v1',JSON.stringify({sec:720,at:Date.now()-11*60000}));
  });
  await p.reload({waitUntil:'domcontentloaded'});
  await start();
  const stale=await drive(48);
  assert.equal(stale.up,false,'eleven minutes after the last watching, the old count is not carried: '+JSON.stringify(stale));
  const fresh=await drive(144);
  assert.equal(fresh.up,true,'and a full fifteen minutes of this sitting brings the card again: '+JSON.stringify(fresh));
  console.log('PASS: the break reminder carries its watching across a reload inside ten minutes, and starts fresh outside it.');
}).catch(e=>{console.error(e);process.exitCode=1;});
