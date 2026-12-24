// Round 10732 (w12): the Break reminder's hint says "Suggests a rest after this much active watching." Round 9840
// drove the tick with the file playing and measured when the card arrives; nothing measured the other half of that
// word - a video sitting paused. Thirty minutes of wall-clock ticks with the video paused must not raise the card,
// and the same card must still arrive a full stretch of playing after that.
const assert=require('node:assert/strict');
const run=require('./round445-harness.cjs');

run(async ({p,boot,pick,files})=>{
  const drive=ticks=>p.evaluate(n=>{
    const real=Date.now; let t=real(); Date.now=()=>t;
    try{ for(let i=0;i<n;i++){ t+=5000; window.__vpBreakTick(); } } finally { Date.now=real; }
    const c=document.getElementById('vpBreak');
    return {up:!!c, h3:c?c.querySelector('h3').textContent:null, paused:document.querySelector('#lpVideo').paused};
  },ticks);

  await boot();
  await p.evaluate(()=>{
    localStorage.setItem('vp-break.v1','15');
    const pr=JSON.parse(localStorage.getItem('vp-prefs.v1')||'{}');
    pr.eyeRest=0;
    localStorage.setItem('vp-prefs.v1',JSON.stringify(pr));
  });
  await p.reload({waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.__vpMainOk325&&window.__vpLocalQueue443,null,{timeout:60000});
  await pick([files[0]]);
  await p.locator('#lpVideo').evaluate(v=>{v.volume=0;return v.play();});
  await p.waitForTimeout(500);
  await p.locator('#lpVideo').evaluate(v=>v.pause());
  assert.equal(await p.locator('#lpVideo').evaluate(v=>v.paused),true,'the file is paused for the first stretch');

  const idle=await drive(360);
  assert.equal(idle.up,false,'thirty minutes with the video paused is not active watching, so no card: '+JSON.stringify(idle));

  await p.locator('#lpVideo').evaluate(v=>v.play());
  await p.waitForTimeout(400);
  const played=await drive(190);
  assert.equal(played.up,true,'and the card still arrives after a full stretch of playing: '+JSON.stringify(played));
  assert.match(played.h3,/Time for a short break\?/,'with its own words: '+played.h3);
  assert.equal(played.paused,false,'it suggests a rest and does not pause the file');
  console.log('PASS: the break reminder counts active watching only - a paused video holds it, and playing brings the card on time.');
}).catch(e=>{console.error(e);process.exitCode=1;});
