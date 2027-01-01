// GUARD-BUDGET: 120 s - four swipe distances on one page, each measured with one swipe left after topping the position up
// with the pad's own forward taps, measured 64 s alone on this box.
// Round 17480 (w12, timers lane): the "Horizontal swipe distance" chips - 15s / 30s / 60s / 90s, prefs.swipeStep - and the
// sentence they write into the pad: "Swipe left or right to jump {n} seconds." Three guards mention swipeStep and the one
// that measures a swipe (round13070's pin) measures it at the default 30 only, so 15, 60 and 90 were never measured at all.
// Measured on the tip, two ways: swipeStep266() fixed at 30 (so the chip says 15s and the pad still says 30s) goes RED in
// 31 s, and the seek alone fixed at 30 with the sentence left honest goes RED in 34 s - "and it asks for 15 back from 59.5:
// 30.25".
// Clean: 64 s, four distances, 0 wrong.
// Run: NODE_PATH=<node_modules> node tests/round17480-every-swipe-distance-moves-by-the-seconds-its-chip-names.browser.cjs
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
  const secs=t=>{const m=/(\d+):(\d\d)/.exec(t);return m?Number(m[1])*60+Number(m[2]):null;};
  // a longer video, so a 90 second step back has room to land on
  const fr=await fake.playerFrame(p);
  await fr.evaluate(()=>{ window.__fakeState.duration=600; try{window.parent.postMessage(JSON.stringify({event:'infoDelivery',info:{currentTime:window.__fakeState.time,duration:600,muted:false}}),'*');}catch(e){} });
  await p.waitForTimeout(400);
  // get the video well past the longest step with the pad's own forward taps, so a swipe back has room
  for(let i=0;i<11;i++){ await play.padTap(p,'#gpRight'); await p.waitForTimeout(120); }
  T('playing, position ' + JSON.stringify(await play.position(p)));
  for(const n of [15,30,60,90]){
    await p.locator('#swipeChips266 button[data-n="'+n+'"]').click();
    await p.waitForTimeout(250);
    const stored=await p.evaluate(()=>JSON.parse(localStorage.getItem('vp-prefs.v1')||'{}').swipeStep);
    assert.equal(stored,n,'the '+n+'s chip writes '+n+' to the prefs (got '+stored+')');
    const padText=await p.evaluate(()=>((document.getElementById('gesturePad')||{}).textContent||'').replace(/\s+/g,' '));
    assert.match(padText,new RegExp('Swipe left or right: '+n+'s'),'and the pad says a swipe moves '+n+'s: '+padText.slice(0,120));
    // top the position up with the pad's own forward taps until a step of this size has room to land
    for(let g=0; g<20 && ((await play.position(p)||{}).pos||0) < n + 12; g++){ await play.padTap(p,'#gpRight'); await p.waitForTimeout(120); }
    const before=(await play.position(p)||{}).pos;
    const had=(await seeks()).length;
    await play.padSwipe(p,'left');
    const line=await said();
    const m=/Back (\d+) seconds, now at (\d+:\d\d)/.exec(line);
    assert.ok(m,'the pad says what the swipe did: "'+line+'"');
    assert.equal(Number(m[1]),n,'and it says it went back the '+n+' seconds the chip names: "'+line+'"');
    const told=(await seeks()).slice(had);
    assert.ok(told.length>=1,'the swipe asks the player to seek: '+JSON.stringify(told));
    assert.ok(Math.abs(told[told.length-1]-(before-n))<=4,'and it asks for '+n+' back from '+before+': '+told[told.length-1]);
    T('step '+n+' ok ('+before+' -> '+told[told.length-1]+')');
  }
  console.log('PASS every horizontal swipe distance moves the video by the seconds its chip names');
}).catch(e=>{console.error('FAIL '+String(e.message||e).split('\n')[0]);process.exitCode=1;});

