// GUARD-BUDGET: 180 s - three cases on one page (a card up at midnight, no card, and the card's own Pause), measured NN s alone on this box.
// Round 17635 (w12, timers lane): the daily-limit card is a per-day card - the day's use is zero a minute after midnight - but
// the tick returned early while the card was up, before the day-rollover reset, so the card stayed on screen and the video the
// card had paused stayed dead into the new day. The rollover now runs first: it resets the day, takes the card down and gives
// the video back only when the card itself paused it (round 17620's rule); the card's own "Pause" answer still means paused.
const assert=require('node:assert/strict');
const run=require('./round445-harness.cjs');
const S=Date.now(); const T=m=>console.error('t '+((Date.now()-S)/1000).toFixed(1)+' '+m);
run(async({p,boot,pick,files})=>{
  const paused=()=>p.evaluate(()=>document.querySelector('#lpVideo').paused);
  const card=()=>p.evaluate(()=>!!document.querySelector('[data-a="more"]'));
  const setPrefs=(patch)=>p.evaluate((p2)=>{const pr=JSON.parse(localStorage.getItem('vp-prefs.v1')||'{}');Object.assign(pr,p2);localStorage.setItem('vp-prefs.v1',JSON.stringify(pr));},patch);
  const bumpUsed=(secs)=>p.evaluate((s)=>{for(const k of Object.keys(localStorage)){if(!/stat/i.test(k))continue;
    try{const st=JSON.parse(localStorage.getItem(k)||'null');if(st&&st.days&&typeof st.days==='object'){const ds=Object.keys(st.days);for(const d of ds) st.days[d]=s;localStorage.setItem(k,JSON.stringify(st));return ds.join(',');}}catch(e){}}return null;},secs);
  const play=async()=>{await pick([files[0]]);await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.loop=true;v.volume=0;return v.play();});
    await p.waitForFunction(()=>{const v=document.querySelector('#lpVideo');return v&&!v.paused;},null,{timeout:8000});};
  const waitCard=async(want)=>{for(let i=0;i<14;i++){await p.clock.runFor(11000);if((await card())===want)return true;}return false;};
  const pastMidnight=async()=>{for(let i=0;i<70;i++){await p.clock.runFor(11000);
    const h=await p.evaluate(()=>new Date().getHours());
    if(h===0){ for(let j=0;j<3;j++) await p.clock.runFor(11000); return true; }} return false;};

  // clock at 23:50 on the day the stats were written, so the rollover is a few ticks away
  await boot();
  await setPrefs({lang:'en',volume:0,dailyLimit:30});
  const now=new Date();
  await p.clock.install({time:new Date(now.getFullYear(),now.getMonth(),now.getDate(),23,50,0)});
  await p.reload({waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.__vpMainOk325,null,{timeout:60000});
  await play();
  await p.waitForTimeout(1500);
  assert.ok(await bumpUsed(1900),'premise: the day has a used-seconds figure to raise');
  await p.reload({waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.__vpMainOk325,null,{timeout:60000});
  await play();
  assert.equal(await waitCard(true),true,'premise: the limit card comes up before midnight');
  assert.equal(await paused(),true,'premise: the card paused the video it found playing');
  T('card up before midnight');
  await pastMidnight();
  assert.equal(await card(),false,'the card lifts when the day rolls over - the new day has no use of its own');
  assert.equal(await paused(),false,'and the video the card paused plays into the new day');
  T('rollover with the card up ok');

  // no card at midnight: nothing happens
  await p.evaluate(()=>{const v=document.querySelector('#lpVideo');return v.paused?v.play():null;});
  await p.waitForTimeout(200);
  await setPrefs({dailyLimit:0});
  await p.reload({waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.__vpMainOk325,null,{timeout:60000});
  await play();
  await pastMidnight();
  assert.equal(await card(),false,'with no limit set the rollover shows no card');
  assert.equal(await paused(),false,'and nothing pauses what is playing');
  T('rollover with no card ok');

  // the card's own Pause: the rollover must not resume what the person paused
  await setPrefs({dailyLimit:30});
  await bumpUsed(1900);
  await p.reload({waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.__vpMainOk325,null,{timeout:60000});
  await play();
  assert.equal(await waitCard(true),true,'premise: the card comes up for the Pause case');
  await p.evaluate(()=>{const b=document.querySelector('[data-a="pause"]');if(b)b.click();});
  await p.waitForTimeout(600);
  assert.equal(await paused(),true,'premise: the card\'s Pause leaves the video paused');
  await pastMidnight();
  assert.equal(await paused(),true,'and the day rolling over does not undo the person\'s own Pause');
  T('rollover after Pause ok');
  console.log('PASS the limit card lifts when the day rolls over, and only then');
}).catch(e=>{console.error('FAIL '+String(e.message||e).split('\n')[0]);process.exitCode=1;});
