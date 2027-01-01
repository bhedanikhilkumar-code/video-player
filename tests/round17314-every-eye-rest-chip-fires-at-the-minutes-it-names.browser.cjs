// Round 17314 (w12, timers lane): the Eye rest row's three chips - 20, 30 and 45 minutes - and the promise under them:
// "After this much watching, the video pauses for a 20 second eye break and then continues." Eleven guards drive this card's
// tick and every one that sets the interval sets it to 20, so the 30 and 45 minute chips were never measured at their fire
// points. Measured with the chip arming clamped to Math.min(o[0], 20) and again with eyeDue268 clamped to Math.min(mins, 20):
// this guard went red in 20 s both times, and round10709 stayed green under the first.
// It drives all three chips in one boot with the app's own tick (window.__vpEyeTick268): the chip writes its own number to
// vp-prefs.v1.eyeRest, the toast says "Eye rest is {n} minutes.", nothing is asked one minute short, and the card is up at it.
// Note the card's shape: eyeClose268 leaves #eyeOverlay268 in the DOM and sets hidden, so "up" reads hidden, not existence.
// Clean: 21 s, three chips, 0 wrong.
// Run: NODE_PATH=<node_modules> node tests/round17314-every-eye-rest-chip-fires-at-the-minutes-it-names.browser.cjs
const assert=require('node:assert/strict');
require('./round445-harness.cjs')(async({p,boot,pick,files})=>{
  const S=Date.now(); const T=m=>console.error('t '+((Date.now()-S)/1000).toFixed(1)+' '+m);
  const drive=ticks=>p.evaluate(n=>{
    for(let i=0;i<n;i++) window.__vpEyeTick268();
    const o=document.getElementById('eyeOverlay268'); return {up:!!(o&&!o.hidden), head:(document.querySelector('#eyeOverlay268 h3')||{}).textContent||''};
  },ticks);
  const eyeRow=()=>p.evaluate(()=>{
    // the eye-rest row is the one holding 20/30/45 minute chips inside the card whose hint talks about the eye break
    const cands=[].filter.call(document.querySelectorAll('button'),b=>b.textContent.trim()==='20 min');
    for(const b of cands){
      let el=b.parentElement, up=0;
      while(el&&up<6){ if(/eye break|Rest your eyes|Eye rest/i.test(el.textContent||'')) { el.setAttribute('data-eye-row','1'); return el.textContent.replace(/\s+/g,' ').slice(0,80);} el=el.parentElement; up++; }
    }
    return null;
  });
  const clickChip=n=>p.evaluate(n=>{
    const row=document.querySelector('[data-eye-row]');
    if(!row) throw new Error('the eye-rest row is missing');
    const b=[].find.call(row.querySelectorAll('button'),x=>x.textContent.trim()===n+' min');
    if(!b) throw new Error('no '+n+' min chip in the eye row');
    b.click(); return b.textContent.trim();
  },n);
  const toast=()=>p.evaluate(()=>((document.getElementById('vpToast')||{}).textContent||'').replace(/\s+/g,' ').trim());
  const stored=()=>p.evaluate(()=>{try{return JSON.parse(localStorage.getItem('vp-prefs.v1')||'{}').eyeRest;}catch(e){return null;}});

  await boot();
  await pick([files[0]]);
  await p.locator('#lpVideo').evaluate(v=>{v.volume=0;return v.play();});
  await p.waitForTimeout(600);
  const rowText=await eyeRow();
  assert.ok(rowText,'the eye-rest row is on the page: '+rowText);
  T('row: '+rowText);

  const seen=[];
  for(const n of [20,30,45]){
    await clickChip(n);
    await p.waitForTimeout(250);
    assert.equal(await stored(),n,'the chip that says '+n+' minutes writes '+n+' to the prefs (got '+(await stored())+')');
    assert.match(await toast(),new RegExp('Eye rest is '+n+' minutes\\.'),'and says so: '+(await toast()));
    const under=await drive((n-1)*60);
    assert.equal(under.up,false,'nothing is asked at '+(n-1)+' minutes of watching against the '+n+'-minute choice: '+JSON.stringify(under));
    const over=await drive(60);
    assert.equal(over.up,true,'and the '+n+'-minute chip asks at '+n+' minutes, not later: '+JSON.stringify(over));
    assert.match(over.head,/Rest your eyes/,'with its own words: '+over.head);
    await p.evaluate(()=>{const b=document.querySelector('#eyeOverlay268 .eyeSkip268'); if(b) b.click();});
    await p.waitForFunction(()=>{const o=document.getElementById('eyeOverlay268');return !o||o.hidden;},null,{timeout:5000}).catch(()=>{});
    const gone=await p.evaluate(()=>{const o=document.getElementById('eyeOverlay268');return !o||o.hidden;});
    assert.equal(gone,true,'Skip rest takes the card away before the next chip is tried');
    seen.push(n);
  }
  assert.deepEqual(seen,[20,30,45],'all three chips were driven: '+JSON.stringify(seen));
  T('done');
  console.log('PASS all three eye-rest chips fire at the minutes they name');
}).catch(e=>{console.error('FAIL '+String(e.message||e).split('\n')[0]);process.exitCode=1;});

