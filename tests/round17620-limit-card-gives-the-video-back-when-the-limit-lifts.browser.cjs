// GUARD-BUDGET: 150 s - three cases on one page (Off, a raise that still crosses, and Pause), measured NN s alone on this box.
// Round 17620 (w12, timers lane): the daily-limit card pauses what it found playing, and round 8821 made its own two answers
// give the video back ("+15 min more", "Keep watching today"). Changing the limit in settings dismisses the same card without
// giving anything back, so the person turns the limit off and the video they were watching stays dead. The card's "Pause"
// answer must keep it paused - that is the one case where staying paused is the promise.
const assert=require('node:assert/strict');
const run=require('./round445-harness.cjs');
const S=Date.now(); const T=m=>console.error('t '+((Date.now()-S)/1000).toFixed(1)+' '+m);
run(async({p,boot,pick,files})=>{
  const paused=()=>p.evaluate(()=>document.querySelector('#lpVideo').paused);
  const card=()=>p.evaluate(()=>!!document.querySelector('[data-a="more"]'));
  const setPrefs=(patch)=>p.evaluate((p2)=>{const pr=JSON.parse(localStorage.getItem('vp-prefs.v1')||'{}');Object.assign(pr,p2);localStorage.setItem('vp-prefs.v1',JSON.stringify(pr));},patch);
  const bumpUsed=(secs)=>p.evaluate((s)=>{
    for(const k of Object.keys(localStorage)){ if(!/stat/i.test(k)) continue;
      try{const st=JSON.parse(localStorage.getItem(k)||'null'); if(st&&st.days&&typeof st.days==='object'){
        const day=Object.keys(st.days)[0]; if(day){st.days[day]=s; localStorage.setItem(k,JSON.stringify(st)); return [k,day];}}}catch(e){} }
    return null;},secs);
  const play=async()=>{await pick([files[0]]);await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.loop=true;v.volume=0;return v.play();});
    await p.waitForFunction(()=>{const v=document.querySelector('#lpVideo');return v&&!v.paused;},null,{timeout:8000});};
  const waitCard=async(want=true)=>{for(let i=0;i<14;i++){await p.waitForTimeout(1000);if((await card())===want)return true;}return false;};
  const pressChip=async(label)=>p.evaluate((l)=>{const b=[...document.querySelectorAll('#dlimChips button')].find((x)=>x.textContent.trim()===l);if(b)b.click();return !!b;},label);
  const pressCard=async(which)=>p.evaluate((w)=>{const b=document.querySelector('[data-a="'+w+'"]');if(b)b.click();return !!b;},which);

  await boot();
  await setPrefs({lang:'en',volume:0,dailyLimit:30});
  await boot();
  await play();
  await p.waitForTimeout(2500);
  assert.ok(await bumpUsed(1900),'premise: the day has a used-seconds figure to raise');
  await p.reload({waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.__vpMainOk325,null,{timeout:60000});
  await play();
  assert.equal(await waitCard(true),true,'premise: the limit card comes up when the day is over its limit');
  assert.equal(await paused(),true,'premise: the card paused the video it found playing');
  T('card up, video paused');

  // (a) the limit is turned Off: the card goes and the video comes back
  assert.equal(await pressChip('Off'),true,'premise: the settings row carries its Off chip');
  await p.waitForTimeout(1200);
  assert.equal(await card(),false,'turning the limit off closes the card');
  assert.equal(await paused(),false,'and the video the card paused plays again, instead of staying dead');
  T('off ok');

  // (b) a raise that still leaves the day over the limit: no give-back, and the card comes back
  await bumpUsed(20000);
  await setPrefs({dailyLimit: 30});
  await p.reload({waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.__vpMainOk325,null,{timeout:60000});
  await play();
  assert.equal(await waitCard(true),true,'premise: the card comes up again for a day far over its limit');
  assert.equal(await pressChip('4 hr'),true,'premise: the settings row carries its 4 hr chip');
  await p.waitForTimeout(1200);
  assert.equal(await paused(),true,'a raise that still crosses the limit leaves the video paused');
  await p.evaluate(()=>{const v=document.querySelector('#lpVideo');return v.play();});
  await p.waitForTimeout(300);
  assert.equal(await waitCard(true),true,'and the card comes back as soon as anything plays again, because the limit still applies');
  T('raise ok');

  // (c) the card's own Pause answer: staying paused is the promise
  await bumpUsed(1900);
  await setPrefs({dailyLimit: 30});
  await p.reload({waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.__vpMainOk325,null,{timeout:60000});
  await play();
  assert.equal(await waitCard(true),true,'premise: the card comes up for the Pause case');
  assert.equal(await pressCard('pause'),true,'premise: the card carries its Pause answer');
  await p.waitForTimeout(1200);
  assert.equal(await card(),false,'Pause closes the card');
  assert.equal(await paused(),true,'and Pause keeps the video paused - that is what it is for');
  T('pause ok');
  console.log('PASS the limit card gives the video back when the limit lifts, and only then');
}).catch(e=>{console.error('FAIL '+String(e.message||e).split('\n')[0]);process.exitCode=1;});
