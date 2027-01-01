// Round 10731 (w12): the "-10 min" chip's own boundary. It takes ten minutes off, and with eleven minutes or less
// left it refuses and says why ("Less than 11 minutes left - use Off to stop the timer.") instead of ending the
// timer by accident. No test named that sentence before this one.
const assert=require('node:assert/strict');
require('./round445-harness.cjs')(async({p,pick,files})=>{
  await p.locator('#linkInput').fill('https://youtube.com/watch?v=dQw4w9WgXcQ');
  await p.locator('#loadBtn').click();
  await p.locator('#ctl-sleep').evaluate(e=>{e.open=true;});
  await pick(files.slice(0,1));
  await p.locator('#lpVideo').evaluate(v=>{v.volume=0;return v.play();});
  const end=()=>p.evaluate(()=>Number(localStorage.getItem('vp-sleep-end.v1')));
  const label=()=>p.locator('#sleepLabel').innerText();
  const say=async()=>{
    for(let i=0;i<16;i++){
      await p.waitForTimeout(250);
      const t=await p.evaluate(()=>{const el=document.getElementById('vpToast');return el?{text:(el.innerText||'').replace(/\s+/g,' ').trim(),shown:el.className.indexOf('show')>=0}:null;});
      if(t&&t.shown&&t.text) return t;
    }
    return {text:'',shown:false};
  };

  await p.locator('#sleepMinutes').fill('20');
  await p.locator('#sleepStart').click();
  await p.waitForTimeout(700);
  assert.match(await label(),/Pauses in (19|20):/,'twenty minutes armed: '+await label());
  const before=await end();
  await p.locator('#sleepShrink').click();
  await p.waitForTimeout(700);
  const after=await end();
  assert.equal(before-after,600000,'"-10 min" moves the end of the timer ten minutes earlier');
  assert.match(await label(),/Pauses in (9|10):/,'and the card says about ten minutes are left: '+await label());

  await p.locator('#sleepShrink').click();
  const told=await say();
  assert.match(told.text,/Less than 11 minutes left - use Off to stop the timer\./,'with ten minutes left the chip says why it will not take ten more off: '+JSON.stringify(told));
  assert.equal(await end(),after,'and the timer is untouched by the refused press');
  await p.waitForTimeout(1200);
  assert.match(await label(),/Pauses in (9|10):/,'the timer is still counting, not stopped: '+await label());
  console.log('PASS: "-10 min" takes ten minutes off and, inside eleven minutes, says so and leaves the timer running.');
}).catch(e=>{console.error(e);process.exitCode=1;});
