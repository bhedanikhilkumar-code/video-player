// Round 10743 (w12): the sleep timer's session line counts videos. The count was a delta of play counts taken when
// the timer was set, so the video that was already playing at that moment never counted - a minute of watching said
// "This session: 1 min, 0 videos". This guard drives both halves: one video played through the session counts once,
// and one video replayed during the session still counts once.
const assert=require('node:assert/strict');
require('./round445-harness.cjs')(async({p,pick,files})=>{
  const label=()=>p.locator('#sleepLabel').innerText();
  const vids=async()=>{
    const t=await label();
    const m=t.match(/This session: \d+ min, (\d+) video/);
    return {said:t, n:m?Number(m[1]):null};
  };
  const step=async()=>{
    await p.evaluate(()=>{window.__n743=Date.now;window.__d743=0;Date.now=()=>window.__n743()+window.__d743;});
    await p.evaluate(()=>{window.__d743=70000;});
    await p.waitForTimeout(2500);
  };
  const arm=async()=>{
    await p.locator('#sleepMinutes').fill('1');
    await p.locator('#sleepStart').click();
    await p.waitForTimeout(400);
  };

  await p.locator('#linkInput').fill('https://youtube.com/watch?v=dQw4w9WgXcQ');
  await p.locator('#loadBtn').click();
  await p.locator('#ctl-sleep').evaluate(e=>{e.open=true;});
  await pick(files.slice(0,1));
  await p.locator('#lpVideo').evaluate(v=>{v.volume=0;return v.play();});
  await p.waitForTimeout(800);

  // one video, already playing when the timer was set, playing through the session
  await arm();
  await p.waitForTimeout(1200);
  await step();
  const once=await vids();
  assert.match(once.said,/Sleep timer finished/,'the timer fired: '+once.said);
  assert.equal(once.n,1,'a video watched through the session is one video, not none: '+once.said);

  // one video replayed inside the session is still one video
  await p.reload({waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.__vpMainOk325&&window.__vpLocalQueue443,null,{timeout:60000});
  await p.locator('#ctl-sleep').evaluate(e=>{e.open=true;});
  await pick(files.slice(0,1));
  await p.locator('#lpVideo').evaluate(v=>{v.volume=0;return v.play();});
  await p.waitForTimeout(800);
  await arm();
  await p.locator('#lpVideo').evaluate(v=>v.pause());
  await p.waitForTimeout(300);
  await p.locator('#lpVideo').evaluate(v=>{v.currentTime=0;return v.play();});
  await p.waitForTimeout(800);
  await step();
  const replayed=await vids();
  assert.equal(replayed.n,1,'one video replayed during the session is one video, not two: '+replayed.said);
  console.log('PASS: the session line counts the video that was already playing, and counts a replayed one once.');
}).catch(e=>{console.error(e);process.exitCode=1;});
