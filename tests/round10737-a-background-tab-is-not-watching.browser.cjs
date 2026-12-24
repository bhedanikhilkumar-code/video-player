// Round 10737 (w12): the Break reminder's promise is "a rest after this much active watching". A tab in the background
// is not watching, and the card's own tick says so by returning early when the page is hidden. Nothing measured what
// that means for a person: leave the tab for an hour, come back, and the count should be where it was - not spent, and
// not thrown away either.
const assert=require('node:assert/strict');
require('./round445-harness.cjs')(async({p,boot,pick,files})=>{
  const drive=ticks=>p.evaluate(n=>{
    const real=Date.now; let t=real(); Date.now=()=>t;
    try{ for(let i=0;i<n;i++){ t+=5000; window.__vpBreakTick(); } } finally { Date.now=real; }
    const c=document.getElementById('vpBreak');
    return {up:!!c, h3:c?c.querySelector('h3').textContent:null};
  },ticks);
  const hidden=on=>p.evaluate(v=>{window.__hid737=v;},on);

  await boot();
  await p.evaluate(()=>{
    const pr=JSON.parse(localStorage.getItem('vp-prefs.v1')||'{}');
    pr.eyeRest=0;
    localStorage.setItem('vp-prefs.v1',JSON.stringify(pr));
    localStorage.setItem('vp-break.v1','15');
  });
  await p.reload({waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.__vpMainOk325&&window.__vpLocalQueue443,null,{timeout:60000});
  await pick([files[0]]);
  await p.locator('#lpVideo').evaluate(v=>{v.volume=0;return v.play();});
  await p.waitForTimeout(500);
  // the page's own visibility flag, which is what the tick reads
  await p.evaluate(()=>{
    window.__hid737=false;
    Object.defineProperty(document,'hidden',{configurable:true,get:()=>window.__hid737});
  });

  const twelve=await drive(144);
  assert.equal(twelve.up,false,'twelve minutes of watching against fifteen raises nothing: '+JSON.stringify(twelve));

  await hidden(true);
  const away=await drive(360);
  assert.equal(away.up,false,'half an hour in the background is not watching, so no card comes of it: '+JSON.stringify(away));

  await hidden(false);
  const two=await drive(24);
  assert.equal(two.up,false,'back in the tab, two minutes is still short of the fifteen: '+JSON.stringify(two));

  const past=await drive(24);
  assert.equal(past.up,true,'and the count resumes where it was left, so the card arrives on the watching alone: '+JSON.stringify(past));
  assert.match(past.h3,/Time for a short break\?/,'with its own words: '+past.h3);
  console.log('PASS: the break reminder counts watching, not wall time - a background tab neither spends the count nor throws it away.');
}).catch(e=>{console.error(e);process.exitCode=1;});
