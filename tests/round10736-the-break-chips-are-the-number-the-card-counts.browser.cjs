// Round 10736 (w12): the Break reminder's chips say how much active watching the card waits for. Round 9840 drove the
// card to the minute it fires at the fifteen-minute choice; nothing measured the chips themselves - that the number on
// the chip is the number the card counts, and that changing the chip starts the count again rather than carrying the
// old watching over to the new number.
const assert=require('node:assert/strict');
require('./round445-harness.cjs')(async({p,boot,pick,files})=>{
  const drive=ticks=>p.evaluate(n=>{
    const real=Date.now; let t=real(); Date.now=()=>t;
    try{ for(let i=0;i<n;i++){ t+=5000; window.__vpBreakTick(); } } finally { Date.now=real; }
    const c=document.getElementById('vpBreak');
    return {up:!!c, h3:c?c.querySelector('h3').textContent:null};
  },ticks);
  const chip=label=>p.locator('#brkChips button',{hasText:label}).first();

  await boot();
  await p.evaluate(()=>{
    const pr=JSON.parse(localStorage.getItem('vp-prefs.v1')||'{}');
    pr.eyeRest=0;
    localStorage.setItem('vp-prefs.v1',JSON.stringify(pr));
  });
  await p.reload({waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.__vpMainOk325&&window.__vpLocalQueue443,null,{timeout:60000});
  await pick([files[0]]);
  await p.locator('#lpVideo').evaluate(v=>{v.volume=0;return v.play();});
  await p.waitForTimeout(500);

  await chip('30 min').click();
  await p.waitForTimeout(300);
  const ten=await drive(120);
  assert.equal(ten.up,false,'ten minutes of watching against a thirty-minute choice raises nothing: '+JSON.stringify(ten));

  await chip('15 min').click();
  await p.waitForTimeout(300);
  const fourteen=await drive(168);
  assert.equal(fourteen.up,false,'changing the chip starts the count again: fourteen minutes later the fifteen-minute card is not up yet: '+JSON.stringify(fourteen));

  const past=await drive(20);
  assert.equal(past.up,true,'and the chip that says fifteen minutes is the number the card counts: '+JSON.stringify(past));
  assert.match(past.h3,/Time for a short break\?/,'with its own words: '+past.h3);
  console.log('PASS: the break reminder counts the number on its chip, and changing the chip starts the count again.');
}).catch(e=>{console.error(e);process.exitCode=1;});
