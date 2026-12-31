// Round 10734 (w12): the rest card says "Rest a little - the video waits paused." and starts the video again when the
// break ends. The card's rule is the snapshot it takes when the break begins, so a pause the person makes during the
// break used to be thrown away: the break started the file anyway. Round 10734 makes what the person did win over what
// the app does on their behalf, while "I'm back" - their own tap - still resumes.
const assert=require('node:assert/strict');
require('./round445-harness.cjs')(async({p,pick,files})=>{
  await p.locator('#linkInput').fill('https://youtube.com/watch?v=dQw4w9WgXcQ');
  await p.locator('#loadBtn').click();
  await pick(files.slice(0,1));
  const paused=()=>p.locator('#lpVideo').evaluate(v=>v.paused);
  const card=()=>p.evaluate(()=>{const c=document.getElementById('vpBreak');return c?{h3:c.querySelector('h3').textContent,p:c.querySelector('p').textContent,btn:c.querySelector('button').textContent}:null;});
  const playing=()=>p.waitForFunction(()=>document.querySelector('#lpVideo').paused===false,null,{timeout:6000});
  const breakNow=async()=>{
    await p.locator('#takeBreakBtn301').click();
    await p.locator('.vp-ask-in').fill('1');
    await p.locator('.vp-ask-row .chip').last().click();
    await p.waitForTimeout(700);
  };

  await p.locator('#lpVideo').evaluate(v=>{v.volume=0;return v.play();});
  await playing();
  await breakNow();
  const up=await card();
  assert.match(up.h3,/Break time - 1:00/,'the card counts the break down: '+up.h3);
  assert.equal(up.p,'Rest a little - the video waits paused.','with the sentence it promises');
  assert.equal(await paused(),true,'the file it paused is paused');

  // the person starts it again during the break, then stops it themselves
  await p.locator('#lpVideo').evaluate(v=>v.play());
  await playing();
  await p.waitForTimeout(300);
  await p.locator('#lpVideo').evaluate(v=>v.pause());
  await p.waitForTimeout(400);
  assert.equal(await paused(),true,'the person has stopped it themselves, with the break still up');

  await p.evaluate(()=>{window.__n734=Date.now;window.__d734=0;Date.now=()=>window.__n734()+window.__d734;});
  await p.evaluate(()=>{window.__d734=70000;});
  // Lane w2, guard triage: a fixed 2500 ms sleep stood in for "the minute arrives" - the fake clock is already 70 s ahead,
  // so what the guard needs is the app's own note, not a wall-clock wait that can read an empty toast under load.
  await p.waitForFunction(() => {
    const t = document.getElementById('vpToast');
    return !!t && /Break over/.test(t.innerText || '');
  }, null, { timeout: 12000 });
  assert.equal(await card(),null,'when the minute arrives the card goes');
  const toast=await p.evaluate(()=>{const t=document.getElementById('vpToast');return t?t.innerText:'';});
  assert.match(toast,/Break over - welcome back!/,'and the app says the break is over: '+JSON.stringify(toast));
  assert.equal(await paused(),true,'but it leaves the file alone: a pause the person made during the break survives it');

  // their own tap still resumes: that is the person asking for it, not the app acting for them
  await p.locator('#lpVideo').evaluate(v=>v.play());
  await playing();
  await breakNow();
  assert.equal(await paused(),true,'the second break pauses the file again');
  await p.locator('#takeBreakBack301').click();
  await playing();
  assert.equal(await paused(),false,'"I\'m back" starts it again, because that tap is the person asking');
  console.log('PASS: the break no longer starts a video the person paused during it, and "I\'m back" still resumes.');
}).catch(e=>{console.error(e);process.exitCode=1;});
