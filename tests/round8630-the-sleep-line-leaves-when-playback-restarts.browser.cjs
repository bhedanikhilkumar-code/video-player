const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8630: the sleep line describes the stop that just happened, and it has to leave when playback starts
// again. It did not: after the timer stopped a link at its end, the person started the next link, that link's
// transfer ended partway, and the card said "This source stopped partway" while the sleep line still read
// "Stopped at the end of the video (sleep timer)" - two surfaces describing the current playback differently, the
// sleep line claiming the app had deliberately stopped a source it had not touched.
// States driven, with a short link first in the queue and a link whose transfer is cut behind it:
//   1. the timer is armed and says it will stop at the end;
//   2. the timer stops the first link at its end - the line names the sleep stop and playback is paused;
//   3. the person starts the second link, which fails partway: the card names that failure, the row is marked,
//      and the sleep line must stop claiming the sleep stop, because the stop it described is over.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8630-'));
const f=path.join(dir,'short.mp4'), g=path.join(dir,'long.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=15','-t','3','-f','lavfi','-i','sine=frequency=440','-t','3','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=15','-t','10','-f','lavfi','-i','sine=frequency=440','-t','10','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',g]);
const short=fs.readFileSync(f),long=fs.readFileSync(g);
await c.route('**/a.mp4',r=>r.fulfill({status:200,headers:{'content-type':'video/mp4','accept-ranges':'none','cache-control':'no-store'},body:short}));
await c.route('**/b.mp4',r=>r.fulfill({status:200,headers:{'content-type':'video/mp4','accept-ranges':'none','cache-control':'no-store'},body:long.subarray(0,Math.floor(long.length*0.55))}));
const read=()=>p.evaluate(()=>{const v=document.getElementById('lpVideo');
  return {src:(v.currentSrc||v.src||'').split('/').pop(),paused:v.paused,err:v.error?v.error.code:null,
    sleep:(document.getElementById('sleepLabel')||{}).textContent.trim(),
    card:document.getElementById('recoveryMsg346').textContent.trim(),
    retry:document.getElementById('recoveryRetry346').disabled?'off':'on',
    rows:[...document.querySelectorAll('#mediaLinkQueueRows347 li')].map(li=>!!li.querySelector('.file-fail'))};});
for(const u of ['https://q.test/a.mp4','https://q.test/b.mp4']){await p.fill('#lpLinkIn303',u);await p.evaluate(()=>document.getElementById('mediaQueueAdd347').click());await p.waitForTimeout(300);}
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 button[data-media-action="play"]')[0].click());
await p.waitForTimeout(800);
await p.evaluate(()=>{const v=document.getElementById('lpVideo');v.muted=true;v.play().catch(()=>{});});
await p.waitForTimeout(400);
await p.evaluate(()=>document.getElementById('sleepEndBtn').click());
const armed=await read();
assert.match(armed.sleep,/Stops at the end of this video/,'the timer is armed ('+armed.sleep+')');
await p.waitForFunction(()=>document.getElementById('lpVideo').ended,null,{timeout:15000});
await p.waitForTimeout(1200);
const stopped=await read();
assert.match(stopped.sleep,/Stopped at the end of the video \(sleep timer\)/,'the timer stopped the first link at its end ('+stopped.sleep+')');
assert.equal(stopped.paused,true,'and playback is paused');
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 button[data-media-action="play"]')[1].click());
await p.waitForTimeout(800);
await p.evaluate(()=>{const v=document.getElementById('lpVideo');v.muted=true;v.play().catch(()=>{});});
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:20000});
await p.waitForTimeout(900);
const failed=await read();
assert.equal(failed.src,'b.mp4','the second link is the one on screen');
assert.match(failed.card,/stopped partway/,'the card names its failure ('+failed.card+')');
assert.equal(failed.rows[1],true,'and its row is marked (8627)');
assert.equal(failed.retry,'on','a failure of the current source still offers its Retry');
assert.doesNotMatch(failed.sleep,/Stopped at the end of the video/,'the sleep line stops claiming a stop that is over ('+failed.sleep+')');
console.log('round 8630 ok, console errors:',errors.length);
});
