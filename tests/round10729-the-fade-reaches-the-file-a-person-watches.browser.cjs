// Round 10729 (w12): "Fade the sound out in the last minute" and "Fade the picture to dark in the last minute",
// driven on the file a person actually watches. Round 445 drove the fade on the compare card's reference video;
// nothing drove it on the main local player, which is where a downloaded file plays.
const assert=require('node:assert/strict');
require('./round445-harness.cjs')(async({p,pick,files})=>{
  await p.locator('#linkInput').fill('https://youtube.com/watch?v=dQw4w9WgXcQ');
  await p.locator('#loadBtn').click();
  await p.locator('#ctl-sleep').evaluate(e=>{e.open=true;});
  await pick(files.slice(0,1));
  await p.locator('#lpVideo').evaluate(v=>{v.volume=1;return v.play();});
  await p.locator('#sleepMinutes').fill('2');
  await p.locator('#sleepStart').click();
  await p.locator('#sleepFade').check();
  await p.locator('#sleepPicFade').check();
  // The timer's clock is Date.now, so the minute can be stepped inside one page without waiting for it.
  await p.evaluate(()=>{window.__n729=Date.now;window.__d729=0;Date.now=()=>window.__n729()+window.__d729;});
  const step=async ms=>{await p.evaluate(d=>{window.__d729=d;},ms);await p.waitForTimeout(1400);};
  const sound=()=>p.locator('#lpVideo').evaluate(v=>v.volume);
  const dim=async()=>parseFloat((await p.evaluate(()=>document.documentElement.style.getPropertyValue('--vp-sleepfade'))).replace(/[^0-9.]/g,''));

  await step(30000);
  assert.equal(await sound(),1,'halfway through a two-minute timer the fade has not started: the card says the last minute');
  assert.equal(await dim(),1,'and the picture is not dimmed yet either');

  await step(90000);
  const mid=await sound();
  assert.ok(mid<0.75&&mid>=0.05,'thirty seconds left of a one-minute fade, the file a person watches is quieter: '+mid);
  const dimMid=await dim();
  assert.ok(dimMid<0.9&&dimMid>0,'and the picture is darkened with it: brightness('+dimMid+')');
  assert.equal(await p.locator('#lpVideo').evaluate(v=>v.paused),false,'the file is still playing inside the fade');

  await step(125000);
  assert.equal(await p.locator('#lpVideo').evaluate(v=>v.paused),true,'when the timer arrives the file is paused');
  assert.equal(await sound(),1,'and the sound comes back to where it was, not left at 5%');
  assert.equal(await dim(),1,'and the picture comes back too');
  const label=await p.locator('#sleepLabel').innerText();
  assert.match(label,/Sleep timer finished - paused/,'the card says the timer finished: '+label);
  console.log('PASS: the sleep fade reaches the local file it promises - the last minute only, sound and picture, restored at the end.');
}).catch(e=>{console.error(e);process.exitCode=1;});
