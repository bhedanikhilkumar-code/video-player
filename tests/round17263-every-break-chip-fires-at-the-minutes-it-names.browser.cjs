// Round 17263 (w12, timers lane): the Break reminder's four chips - 15, 30, 45 and 60 minutes - and the promise under them:
// "Suggests a rest after this much active watching." round10736 is named for this promise and reads one chip: it clicks 30
// min only to show ten minutes raises nothing, then measures the fire point at 15. Measured with the chip arming cut to
// Math.min(n, 15) - the 30, 45 and 60 chips counting fifteen while the store still says what the chip says - round10736
// stayed green in 25 s and this guard went red in 25 s on the 30-minute chip. So three of the four numbers were unchecked.
// This guard drives all four in one boot with the card's own tick and a stepped Date.now, and for each chip asserts: the
// chip writes its own number to vp-break.v1, nothing is asked one minute short of it, and the card is up two minutes past
// it, with its own words. It asserts it drove all four, so it cannot go quiet by finding none.
// Clean: 29 s. Under the Math.min mutation: red at 25 s.
// Run: NODE_PATH=<node_modules> node tests/round17263-every-break-chip-fires-at-the-minutes-it-names.browser.cjs
const assert=require('node:assert/strict');
require('./round445-harness.cjs')(async({p,boot,pick,files})=>{
  const drive=ticks=>p.evaluate(n=>{
    const real=Date.now; let t=real(); Date.now=()=>t;
    try{ for(let i=0;i<n;i++){ t+=5000; window.__vpBreakTick(); } } finally { Date.now=real; }
    const c=document.getElementById('vpBreak');
    return {up:!!c, h3:c?c.querySelector('h3').textContent:null};
  },ticks);
  const stored=()=>p.evaluate(()=>{try{return localStorage.getItem('vp-break.v1');}catch(e){return null;}});
  const chip=label=>p.locator('#brkChips button',{hasText:label}).first();
  const S=Date.now(); const T=m=>console.error('t '+((Date.now()-S)/1000).toFixed(1)+' '+m);

  await boot();
  await p.evaluate(()=>{const pr=JSON.parse(localStorage.getItem('vp-prefs.v1')||'{}');pr.eyeRest=0;localStorage.setItem('vp-prefs.v1',JSON.stringify(pr));});
  await p.reload({waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.__vpMainOk325&&window.__vpLocalQueue443,null,{timeout:60000});
  await pick([files[0]]);
  await p.locator('#lpVideo').evaluate(v=>{v.volume=0;return v.play();});
  await p.waitForTimeout(500);
  T('ready');

  const seen=[];
  for(const n of [15,30,45,60]){
    await chip(n+' min').click();
    await p.waitForTimeout(250);
    const wrote=await stored();
    assert.equal(wrote,String(n),'the chip that says '+n+' minutes writes '+n+' to the store (got '+wrote+')');
    const under=await drive((n-1)*12);
    assert.equal(under.up,false,'nothing is asked at '+(n-1)+' minutes of watching against the '+n+'-minute choice: '+JSON.stringify(under));
    const over=await drive(24);
    assert.equal(over.up,true,'and the '+n+'-minute chip asks at '+n+'+ minutes, not later: '+JSON.stringify(over));
    assert.match(over.h3,/Time for a short break\?/,'with its own words: '+over.h3);
    await p.evaluate(()=>document.getElementById('vpBreakGo').click());
    await p.waitForTimeout(150);
    seen.push(n);
  }
  assert.deepEqual(seen,[15,30,45,60],'all four chips were driven: '+JSON.stringify(seen));
  T('done');
  console.log('PASS all four break chips fire at the minutes they name');
}).catch(e=>{console.error('FAIL '+String(e.message||e).split('\n')[0]);process.exitCode=1;});

