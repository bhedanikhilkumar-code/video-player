const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8632: 8631 made the sleep timer's stop reach the queue's failure countdown by setting the flag the
// countdown checks. This pins the limit of that fix: the flag must stop the automatic advance that was already
// running, and it must not stop the person using the app afterwards.
// Driven, with the end-of-video stop (fast, and the same flag 8631 now sets from the timer):
//   1. a short link plays, the timer stops it at its end, and the flag is set;
//   2. the person presses the next queued link themselves - it opens and plays, which means the stop did not
//      latch the app shut;
//   3. that link fails with automatic next and the skip countdown both on, and the countdown arms normally,
//      because the person has resumed and the stop it was blocking is over.
// If this goes red, 8631 turned a stop into a lock.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8632-'));
const f=path.join(dir,'short.mp4'), g=path.join(dir,'long.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=15','-t','3','-f','lavfi','-i','sine=frequency=440','-t','3','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=15','-t','10','-f','lavfi','-i','sine=frequency=440','-t','10','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',g]);
const short=fs.readFileSync(f),long=fs.readFileSync(g);
await c.route('**/a.mp4',r=>r.fulfill({status:200,headers:{'content-type':'video/mp4','accept-ranges':'none','cache-control':'no-store'},body:short}));
await c.route('**/b.mp4',r=>r.fulfill({status:200,headers:{'content-type':'video/mp4','accept-ranges':'none','cache-control':'no-store'},body:long.subarray(0,Math.floor(long.length*0.55))}));
// A third link so the failure of the second has somewhere to advance to - without it the queue card correctly
// says there is no following link and there is no countdown to test.
await c.route('**/c.mp4',r=>r.fulfill({status:200,headers:{'content-type':'video/mp4','accept-ranges':'none','cache-control':'no-store'},body:short}));
const read=()=>p.evaluate(()=>{const v=document.getElementById('lpVideo');
  return {src:(v.currentSrc||v.src||'').split('/').pop(),paused:v.paused,err:v.error?v.error.code:null,
    flag:!!window.__vpSleepStopped300,sleep:(document.getElementById('sleepLabel')||{}).textContent.trim(),
    qmsg:(document.getElementById('mediaQueueRecoveryMsg349')||{}).textContent||'',
    card:document.getElementById('recoveryMsg346').textContent.trim()};});
for(const id of ['mediaQueueSkip349','mediaQueueAuto347']) await p.evaluate(i=>{const e=document.getElementById(i);if(e){e.checked=true;e.dispatchEvent(new Event('change',{bubbles:true}));}},id);
for(const u of ['https://q.test/a.mp4','https://q.test/b.mp4','https://q.test/c.mp4']){await p.fill('#lpLinkIn303',u);await p.evaluate(()=>document.getElementById('mediaQueueAdd347').click());await p.waitForTimeout(300);}
// The minutes timer is the stop that leaves the flag standing: the end-of-video stop is consumed by the ended
// handlers in the same event, the timer's is not, and that is the one 8631 made visible to the queue. A short
// timer is seeded at load so the stop lands while the first link is playing.
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 button[data-media-action="play"]')[0].click());
await p.waitForTimeout(700);
await p.evaluate(()=>{const v=document.getElementById('lpVideo');v.muted=true;v.play().catch(()=>{});});
await p.evaluate(()=>{document.getElementById('sleepMinutes').value='1';document.getElementById('sleepStart').click();});
await p.waitForFunction(()=>document.getElementById('sleepLabel').textContent.indexOf('Sleep timer finished')===0,null,{timeout:80000});
const stopped=await read();
assert.equal(stopped.flag,true,'the timer stop left the flag the countdown checks standing');
assert.equal(stopped.paused,true,'and playback is stopped ('+stopped.src+')');
assert.match(stopped.sleep,/Sleep timer finished/,'the timer says what it did ('+stopped.sleep+')');
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 button[data-media-action="play"]')[1].click());
await p.waitForTimeout(900);
const opened=await read();
assert.equal(opened.src,'b.mp4','the person press opens the next link ('+opened.src+')');
assert.equal(opened.paused,false,'and it plays - the stop did not latch the app shut');
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:20000});
await p.waitForTimeout(700);
const failed=await read();
assert.match(failed.card,/stopped partway/,'the link failure is named ('+failed.card+')');
assert.match(failed.qmsg,/Next media link in/,'and the countdown arms again, because the person resumed ('+failed.qmsg+')');
console.log('round 8632 ok, console errors:',errors.length);
});
