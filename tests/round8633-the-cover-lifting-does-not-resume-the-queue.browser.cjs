const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8633: the one combination of the three stop paths nobody had driven - a failure countdown, the privacy
// cover, and the minutes sleep timer - and the question is what happens when the cover is lifted again.
// 8612 pins that a countdown stops when the cover goes up. 8631 pins that the timer's stop reaches the countdown.
// Neither asks whether the queue resumes on its own once the cover comes down, and a queue that resumed then
// would start a link after two deliberate stops, with nothing on screen having asked it to.
// Driven, in that order: a queued link fails and its countdown arms; the cover goes up and the countdown stops
// with the cover named as the reason; the minutes timer then fires while the cover is up; the cover comes down,
// and for the next ten seconds nothing may open, nothing may play, and no countdown may restart.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8633-'));
const f=path.join(dir,'long.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=15','-t','10','-f','lavfi','-i','sine=frequency=440','-t','10','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
const buf=fs.readFileSync(f);
await c.route('**/a.mp4',r=>r.fulfill({status:200,headers:{'content-type':'video/mp4','accept-ranges':'none','cache-control':'no-store'},body:buf.subarray(0,Math.floor(buf.length*0.55))}));
for(const n of ['b','c']) await c.route('**/'+n+'.mp4',r=>r.fulfill({status:200,headers:{'content-type':'video/mp4','accept-ranges':'none','cache-control':'no-store'},body:buf}));
const read=()=>p.evaluate(()=>{const v=document.getElementById('lpVideo');
  return {src:(v.currentSrc||v.src||'').split('/').pop(),paused:v.paused,err:v.error?v.error.code:null,
    cover:!!document.querySelector('#privOv269[open]'),flag:!!window.__vpSleepStopped300,
    sleep:(document.getElementById('sleepLabel')||{}).textContent.trim(),
    qmsg:(document.getElementById('mediaQueueRecoveryMsg349')||{}).textContent||''};});
for(const id of ['mediaQueueSkip349','mediaQueueAuto347']) await p.evaluate(i=>{const e=document.getElementById(i);if(e){e.checked=true;e.dispatchEvent(new Event('change',{bubbles:true}));}},id);
for(const u of ['https://q.test/a.mp4','https://q.test/b.mp4','https://q.test/c.mp4']){await p.fill('#lpLinkIn303',u);await p.evaluate(()=>document.getElementById('mediaQueueAdd347').click());await p.waitForTimeout(300);}
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 button[data-media-action="play"]')[0].click());
await p.waitForTimeout(800);
await p.evaluate(()=>{const v=document.getElementById('lpVideo');v.muted=true;v.play().catch(()=>{});});
await p.evaluate(()=>{document.getElementById('sleepMinutes').value='1';document.getElementById('sleepStart').click();});
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:20000});
await p.waitForTimeout(400);
const armed=await read();
assert.match(armed.qmsg,/Next media link in/,'the failure countdown is armed ('+armed.qmsg+')');
await p.evaluate(()=>document.getElementById('privBtn269').click());
await p.waitForTimeout(600);
const covered=await read();
assert.equal(covered.cover,true,'the privacy cover is up');
assert.doesNotMatch(covered.qmsg,/Next media link in/,'and the countdown stopped ('+covered.qmsg+')');
await p.waitForFunction(()=>document.getElementById('sleepLabel').textContent.indexOf('Sleep timer finished')===0,null,{timeout:80000});
const timer=await read();
assert.equal(timer.cover,true,'the timer fired while the cover was up');
assert.match(timer.sleep,/Sleep timer finished/,'and said so ('+timer.sleep+')');
// The cover is its own dialog: tapping it is how a person lifts it, and that path also restores playback if the
// cover itself was what paused it - which is exactly the resume this test has to rule out.
await p.evaluate(()=>document.getElementById('privOv269').click());
await p.waitForTimeout(600);
const lifted=await read();
assert.equal(lifted.cover,false,'the cover is down');
assert.equal(lifted.src,'a.mp4','the queue did not move when the cover came down ('+lifted.src+')');
assert.equal(lifted.paused,true,'and nothing started playing');
await p.waitForTimeout(10000);
const later=await read();
assert.equal(later.src,'a.mp4','still on the failed link ten seconds later ('+later.src+')');
assert.equal(later.paused,true,'and still nothing playing');
assert.doesNotMatch(later.qmsg,/Next media link in/,'no countdown restarted behind it ('+later.qmsg+')');
console.log('round 8633 ok, console errors:',errors.length);
});
