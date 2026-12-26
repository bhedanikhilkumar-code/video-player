const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8631: the sleep timer's stop has to reach the queue's own failure countdown.
// Two different stops exist: the end-of-video stop sets window.__vpSleepStopped300, which the queue's countdown
// checks on every tick, and the minutes timer pauses playback without setting it. So a countdown armed before
// the timer fired started the next link seconds after the timer had said "paused" - the app resuming playback
// after the person had asked it to stop, which is the one thing a sleep timer must never do.
// Driven, the ordering that breaks it rather than the good path: a queued link fails and its eight second
// countdown starts four seconds before a one minute timer is due, so the timer fires while the countdown is
// armed. Then: the queue must not advance, the next link must not play, the timer's own line must stay up, and
// the queue card must say the recovery stopped rather than keep counting down.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8631-'));
const f=path.join(dir,'long.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=15','-t','10','-f','lavfi','-i','sine=frequency=440','-t','10','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
const buf=fs.readFileSync(f);
await c.route('**/a.mp4',r=>r.fulfill({status:200,headers:{'content-type':'video/mp4','accept-ranges':'none','cache-control':'no-store'},body:buf.subarray(0,Math.floor(buf.length*0.55))}));
await c.route('**/b.mp4',r=>r.fulfill({status:200,headers:{'content-type':'video/mp4','accept-ranges':'none','cache-control':'no-store'},body:buf}));
const read=()=>p.evaluate(()=>{const v=document.getElementById('lpVideo');
  return {src:(v.currentSrc||v.src||'').split('/').pop(),paused:v.paused,err:v.error?v.error.code:null,
    sleep:(document.getElementById('sleepLabel')||{}).textContent.trim(),
    qmsg:(document.getElementById('mediaQueueRecoveryMsg349')||{}).textContent||''};});
for(const id of ['mediaQueueSkip349','mediaQueueAuto347']) await p.evaluate(i=>{const e=document.getElementById(i);if(e){e.checked=true;e.dispatchEvent(new Event('change',{bubbles:true}));}},id);
for(const u of ['https://q.test/a.mp4','https://q.test/b.mp4']){await p.fill('#lpLinkIn303',u);await p.evaluate(()=>document.getElementById('mediaQueueAdd347').click());await p.waitForTimeout(300);}
await p.evaluate(()=>{document.getElementById('sleepMinutes').value='1';document.getElementById('sleepStart').click();});
const set=await read();
assert.match(set.sleep,/Pauses in/,'the timer is counting ('+set.sleep+')');
await p.waitForTimeout(50000);
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 button[data-media-action="play"]')[0].click());
await p.waitForTimeout(700);
await p.evaluate(()=>{const v=document.getElementById('lpVideo');v.muted=true;v.play().catch(()=>{});});
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:20000});
await p.waitForTimeout(400);
const armed=await read();
assert.match(armed.qmsg,/Next media link in/,'the failure countdown is armed ('+armed.qmsg+')');
assert.match(armed.sleep,/Pauses in 0:0/,'and the timer is about to fire, so the two overlap ('+armed.sleep+')');
await p.waitForTimeout(9000);
const after=await read();
assert.equal(after.src,'a.mp4','the queue did not move to the next link ('+after.src+')');
assert.match(after.sleep,/Sleep timer finished/,'and the timer\'s own line is still up ('+after.sleep+')');
assert.equal(after.paused,true,'and nothing is playing after the timer stopped it');
assert.doesNotMatch(after.qmsg,/Next media link in/,'the countdown stopped counting ('+after.qmsg+')');
await p.waitForTimeout(6000);
const later=await read();
assert.equal(later.src,'a.mp4','still on the failed link six seconds later ('+later.src+')');
assert.equal(later.paused,true,'and still nothing playing');
console.log('round 8631 ok, console errors:',errors.length);
});
