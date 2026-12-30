// Round 10733 (w12): "Stop at clock time" and "Count down only while playing" are two promises that meet in one place.
// Round 9858 measured the setting on a duration timer: a paused video holds "Pauses in 1:28". A clock-time timer is
// the other kind - it names a time on the clock - and the app keeps that time rather than holding it, even with the
// setting on and nothing playing. Nothing measured that, and nothing measured what the card says when the clock
// arrives and it finds nothing playing to stop.
const assert=require('node:assert/strict');
require('./round445-harness.cjs')(async({p,pick,files})=>{
  await p.locator('#linkInput').fill('https://youtube.com/watch?v=dQw4w9WgXcQ');
  await p.locator('#loadBtn').click();
  await p.locator('#ctl-sleep').evaluate(e=>{e.open=true;});
  await pick(files.slice(0,1));
  await p.locator('#lpVideo').evaluate(v=>{v.volume=0;return v.play();});
  await p.locator('#sleepPlayOnly').check();

  const target=await p.evaluate(()=>{
    const d=new Date(Date.now()+120000);
    return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');
  });
  await p.locator('#sleepAtTime').fill(target);
  await p.locator('#sleepAtBtn').click();
  await p.waitForTimeout(800);
  const armed=await p.locator('#sleepLabel').innerText();
  assert.match(armed,new RegExp('\\(0?'+Number(target.split(':')[0])+':'+target.split(':')[1]+' [AP]M\\)'),'a clock-time timer names the time it stops at: '+armed);

  await p.locator('#lpVideo').evaluate(v=>v.pause());
  await p.evaluate(()=>{window.__n733=Date.now;window.__d733=0;Date.now=()=>window.__n733()+window.__d733;});
  await p.evaluate(()=>{window.__d733=180000;});
  await p.waitForTimeout(2500);

  const done=await p.locator('#sleepLabel').innerText();
  assert.match(done,/Sleep timer finished/,'the clock arrived, so the timer fired even though nothing was playing: '+done);
  assert.ok(done.indexOf('Press Play to continue')<0,'and it does not claim it paused anything - nothing was playing to stop: '+done);
  assert.equal(await p.locator('#lpVideo').evaluate(v=>v.paused),true,'the paused file is left paused, not started');
  console.log('PASS: a clock-time timer keeps its clock with "Count down only while playing" on, and says only that it finished when nothing was playing.');
}).catch(e=>{console.error(e);process.exitCode=1;});
