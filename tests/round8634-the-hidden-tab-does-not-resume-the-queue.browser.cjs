const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8634: the last combination of the stop paths - a failure countdown, a hidden tab, and the minutes sleep
// timer - and the question is what the tab returning does. 8612 pins that a hidden tab stops the countdown; 8633
// pins the same for the cover. Nobody had asked whether the queue picks itself back up when the tab comes back,
// and a queue that did would start a link after two deliberate stops with nothing on screen asking for it.
// Driven in order: a queued link fails and its countdown arms; the tab goes hidden and the countdown stops; the
// minutes timer fires while the tab is hidden - with the real elapsed time recorded rather than assumed, because
// a hidden tab can delay a timer; then the tab returns and for ten seconds nothing may open, nothing may play,
// and no countdown may restart.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8634-'));
const f=path.join(dir,'long.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=15','-t','10','-f','lavfi','-i','sine=frequency=440','-t','10','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
const buf=fs.readFileSync(f);
await c.route('**/a.mp4',r=>r.fulfill({status:200,headers:{'content-type':'video/mp4','accept-ranges':'none','cache-control':'no-store'},body:buf.subarray(0,Math.floor(buf.length*0.55))}));
for(const n of ['b','c']) await c.route('**/'+n+'.mp4',r=>r.fulfill({status:200,headers:{'content-type':'video/mp4','accept-ranges':'none','cache-control':'no-store'},body:buf}));
const read=()=>p.evaluate(()=>{const v=document.getElementById('lpVideo');
  return {src:(v.currentSrc||v.src||'').split('/').pop(),paused:v.paused,err:v.error?v.error.code:null,
    hidden:document.hidden,flag:!!window.__vpSleepStopped300,
    sleep:(document.getElementById('sleepLabel')||{}).textContent.trim(),
    qmsg:(document.getElementById('mediaQueueRecoveryMsg349')||{}).textContent||''};});
const setHidden=on=>p.evaluate(h=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>h});
  Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>h?'hidden':'visible'});
  document.dispatchEvent(new Event('visibilitychange'));},on);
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
await setHidden(true);
await p.waitForTimeout(500);
const hidden=await read();
assert.equal(hidden.hidden,true,'the tab is hidden');
assert.doesNotMatch(hidden.qmsg,/Next media link in/,'and the countdown stopped ('+hidden.qmsg+')');
const t0=Date.now();
await p.waitForFunction(()=>document.getElementById('sleepLabel').textContent.indexOf('Sleep timer finished')===0,null,{timeout:80000});
const elapsed=Math.round((Date.now()-t0)/1000);
const fired=await read();
assert.equal(fired.hidden,true,'the timer fired while the tab was hidden');
assert.match(fired.sleep,/Sleep timer finished/,'and said so ('+fired.sleep+')');
assert.ok(elapsed>=0&&elapsed<=75,'it fired within the minute plus a little, measured rather than assumed ('+elapsed+'s after hiding)');
await setHidden(false);
await p.waitForTimeout(600);
const back=await read();
assert.equal(back.hidden,false,'the tab is back');
assert.equal(back.src,'a.mp4','the queue did not move when the tab returned ('+back.src+')');
assert.equal(back.paused,true,'and nothing started playing');
await p.waitForTimeout(10000);
const later=await read();
assert.equal(later.src,'a.mp4','still on the failed link ten seconds later ('+later.src+')');
assert.equal(later.paused,true,'and still nothing playing');
assert.doesNotMatch(later.qmsg,/Next media link in/,'no countdown restarted behind it ('+later.qmsg+')');
console.log('round 8634 ok, timer fired '+elapsed+'s after hiding, console errors:',errors.length);
});
