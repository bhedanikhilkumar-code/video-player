// GUARD-BUDGET: 120 s - four double-tap steps on one page, each measured with one double tap on the pad, measured 38 s alone on this box.
// Round 17564 (w12, timers lane): "Double-tap skip" offers 5s / 10s / 15s / 30s (prefs.seekStep) and the gesture pad's double
// tap promises to jump that many seconds. dtStep() is what the pad's double tap reads, and the only guard that named it was
// round8138 - a sheet-row TEXT test that reads the words the row prints, never the gesture. So 5, 15 and 30 were never measured
// as a gesture, and neither was 10.
// Measured on the tip, three mutations, each one piece of the promise: dtStep() fixed at 10 RED in 22 s ("and it says it went back
// the 5 seconds the row names: 'Back 10 seconds, now at 0:16.'"), the double-tap branch seeking a fixed 10 RED in 24 s ("and it asks
// for 5 back from 26.75: 16.75"), and the double-tap window closed (350 ms -> 0) RED in 33 s ("the pad says what the double tap
// did: 'Double-tap skip: 5s'"). round8138 stays GREEN under the first mutation - it was reading the row, not the pad.
// Clean: 38 s, four steps, 0 wrong.
// Run: NODE_PATH=<node_modules> node tests/round17564-the-pad-double-tap-skips-the-seconds-the-row-names.browser.cjs
const assert=require('node:assert/strict');
const run=require('./round538-harness.cjs');
const play=require('./play-link.cjs');
const fake=require('./fake-player-iframe.cjs');
const S=Date.now(); const T=m=>console.error('t '+((Date.now()-S)/1000).toFixed(1)+' '+m);
run(async({p,boot})=>{
  await play.trackPosition(p);
  await boot();
  await fake.install(p);
  await play.playLink(p);
  const said=()=>p.evaluate(()=>((document.getElementById('gpMsg')||{}).textContent||'').replace(/\s+/g,' ').trim());
  const seeks=async()=>(await fake.commands(p)).filter(c=>c.func==='seekTo').map(c=>c.args[0]);
  const fr=await fake.playerFrame(p);
  await fr.evaluate(()=>{ window.__fakeState.duration=600; try{window.parent.postMessage(JSON.stringify({event:'infoDelivery',info:{currentTime:window.__fakeState.time,duration:600,muted:false}}),'*');}catch(e){} });
  await p.waitForTimeout(400);
  for(const n of [5,10,15,30]){
    await p.locator('#dtSeekChips button[data-v="'+n+'"]').click();
    await p.waitForTimeout(250);
    const stored=await p.evaluate(()=>JSON.parse(localStorage.getItem('vp-prefs.v1')||'{}').seekStep);
    assert.equal(stored,n,'the '+n+'s chip writes '+n+' to the prefs (got '+stored+')');
    for(let g=0; g<20 && ((await play.position(p)||{}).pos||0) < n + 12; g++){ await play.padTap(p,'#gpRight'); await p.waitForTimeout(420); }
    const before=(await play.position(p)||{}).pos;
    const had=(await seeks()).length;
    await play.padTap(p,'#gpLeft'); await play.padTap(p,'#gpLeft');
    await p.waitForTimeout(400);
    const line=await said();
    const m=/Back (\d+) seconds/.exec(line);
    assert.ok(m,'the pad says what the double tap did: "'+line+'"');
    assert.equal(Number(m[1]),n,'and it says it went back the '+n+' seconds the row names: "'+line+'"');
    const told=(await seeks()).slice(had);
    assert.ok(told.length>=1,'the double tap asks the player to seek: '+JSON.stringify(told));
    assert.ok(Math.abs(told[told.length-1]-(before-n))<=4,'and it asks for '+n+' back from '+before+': '+told[told.length-1]);
    T('step '+n+' ok ('+before+' -> '+told[told.length-1]+')');
  }
  console.log('PASS the pad double tap skips the seconds the Double-tap skip row names');
}).catch(e=>{console.error('FAIL '+String(e.message||e).split('\n')[0]);process.exitCode=1;});

