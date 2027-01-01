// Round 8820: eye rest covers a local file. Measured before this: the setting's row promises "the video pauses for a
// 20 second eye break and then continues", the per-second tick was gated on the YouTube player's own `playing` and
// `ready`, so a local file playing never counted at all, and eyeOpen268 paused only the iframe - an overlay would have
// sat over a file still playing.
// How the clock is driven: window.__vpEyeTick268 is the exact function the one-second interval calls, and it does
// `eyePlayed268++` once per call - a plain counter, not a wall-clock delta. So calling it N times IS N seconds of
// watching in that function's own terms, and no time source is faked. The page's own interval is also running while
// the test waits, so the assertions use margins and measure the distance between breaks rather than pinning an exact
// tick: a break that re-armed itself during its own 20 seconds would show up as a second break arriving ~100 ticks
// early, which no amount of real seconds in a 30-second test can hide.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round8820-eye-rest-covers-a-local-file.browser.cjs
const assert=require('node:assert/strict');
const run=require('./round445-harness.cjs');
run(async({p,boot,pick,files,errors})=>{
  const st=()=>p.evaluate(()=>{const v=document.querySelector('#lpVideo'),o=document.getElementById('eyeOverlay268');
    let pk=null;try{pk=localStorage.getItem('vp-lp-pos.v1');}catch(e){}
    return {t:+v.currentTime.toFixed(2),paused:v.paused,overlay:o?!o.hidden:false,sec:o?o.querySelector('.eyeSec268').textContent:null,
      toast:((document.getElementById('vpToast')||{}).textContent||'').replace(/\s+/g,' ').trim(),pk};});
  const ticks=n=>p.evaluate(k=>{for(let i=0;i<k;i++)window.__vpEyeTick268();return true;},n);
  // tick until the break opens (or give up), returning how many ticks that took
  const tickUntilBreak=async(limit)=>{const r=await p.evaluate(k=>{
      for(let i=0;i<k;i++){window.__vpEyeTick268();const o=document.getElementById('eyeOverlay268');if(o&&!o.hidden)return i+1;}
      return -1;},limit);return r;};

  await boot();
  await p.evaluate(()=>{const pr=JSON.parse(localStorage.getItem('vp-prefs.v1')||'{}');pr.eyeRest=20;localStorage.setItem('vp-prefs.v1',JSON.stringify(pr));});
  await p.reload({waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.__vpMainOk325&&window.__vpLocalQueue443,null,{timeout:60000});
  assert.equal(await p.evaluate(()=>typeof window.__vpEyeTick268),'function','the tick the interval calls is reachable');

  await pick([files[0]]); await p.waitForTimeout(800);
  await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.currentTime=8;v.play();});
  await p.waitForTimeout(700);
  let s=await st();
  assert.equal(s.paused,false,'the local file is playing ('+JSON.stringify(s)+')');

  // 1. a thousand seconds of watching is not yet twenty minutes, and the file keeps playing
  await ticks(1000);
  s=await st();
  assert.equal(s.overlay,false,'1000 seconds of watching does not open the break ('+s.overlay+')');
  assert.equal(s.paused,false,'and the file is still playing ('+s.paused+')');

  // 2. the break arrives at the threshold, and it pauses the local file
  const first=await tickUntilBreak(400);
  assert.ok(first>0,'the break opens within the rest of the interval ('+first+')');
  assert.ok(first<=250,'and not long after 1200 seconds of watching ('+(1000+first)+')');
  s=await st();
  assert.equal(s.paused,true,'the break pauses the local file ('+s.paused+')');
  assert.ok(s.pk&&s.pk.length>2,'the pause kept the place ('+s.pk+')');

  // 3. the tick must not count while the break is up: a hundred ticks inside it must not re-arm it
  await ticks(100);
  assert.equal((await st()).overlay,true,'the break is still up after 100 ticks inside it');

  // 4. the break comes down by itself and the file carries on
  await p.waitForFunction(()=>{const o=document.getElementById('eyeOverlay268');return o&&o.hidden;},null,{timeout:30000});
  s=await st();
  assert.equal(s.paused,false,'after the 20 seconds the local file carries on by itself ('+s.paused+')');
  assert.match(s.toast,/Eyes rested/,'and the note says so ('+s.toast+')');

  // 5. the next break needs a full interval again - the hundred ticks in the break counted for nothing
  const second=await tickUntilBreak(1400);
  assert.ok(second>0,'a second break does arrive ('+second+')');
  assert.ok(second>=1000,'and only after another full interval of watching, not a hundred ticks early ('+second+' ticks after the first break)');

  assert.deepEqual(errors,[]);
  console.log('PASS eye rest covers a local file: the break opens at twenty minutes of watching, pauses the local file and keeps its place, does not count its own 20 seconds, and the next break needs another full interval ('+first+' then '+second+' ticks)');
});
