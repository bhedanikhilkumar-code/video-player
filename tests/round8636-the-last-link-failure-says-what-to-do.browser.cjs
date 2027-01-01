const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8636: the failure that happens when there is nothing to advance to. Every earlier round in this family
// used a following link, so the last-row state - the one where a person has nothing to move on to - had never
// been checked against the three things that talk about it: the row mark, the Retry, and the queue card's own
// "No following media link. Choose a link to continue."
// Driven with a single queued link whose transfer is cut at 55% and both automatic next and the skip countdown on:
//   1. it plays, fails, and the row is marked;
//   2. the queue card says there is no following link rather than counting down to one;
//   3. the recovery card and the player line name the failure, and the card points at the Retry it offers, while
//      the queue card carries the "nothing to advance to" sentence - different words for one state, which is the
//      division the family settled on;
//   4. the Retry is still offered and still reloads that same link - a Retry that did nothing would be the worst
//      possible answer in the one state where it is the only control left.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8636-'));
const f=path.join(dir,'long.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=15','-t','10','-f','lavfi','-i','sine=frequency=440','-t','10','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
const buf=fs.readFileSync(f);
await c.route('**/only.mp4',r=>r.fulfill({status:200,headers:{'content-type':'video/mp4','accept-ranges':'none','cache-control':'no-store'},body:buf.subarray(0,Math.floor(buf.length*0.55))}));
const read=()=>p.evaluate(()=>{const v=document.getElementById('lpVideo');
  return {src:(v.currentSrc||v.src||'').split('/').pop(),t:Math.round((v.currentTime||0)*10)/10,err:v.error?v.error.code:null,
    line:(document.getElementById('lpSessionMsg')||{}).textContent||'',
    card:document.getElementById('recoveryMsg346').textContent.trim(),
    retry:document.getElementById('recoveryRetry346').disabled?'off':'on',
    qmsg:(document.getElementById('mediaQueueRecoveryMsg349')||{}).textContent||'',
    rows:[...document.querySelectorAll('#mediaLinkQueueRows347 li')].map(li=>!!li.querySelector('.file-fail'))};});
for(const id of ['mediaQueueSkip349','mediaQueueAuto347']) await p.evaluate(i=>{const e=document.getElementById(i);if(e){e.checked=true;e.dispatchEvent(new Event('change',{bubbles:true}));}},id);
await p.fill('#lpLinkIn303','https://q.test/only.mp4');
await p.evaluate(()=>document.getElementById('mediaQueueAdd347').click());
await p.waitForTimeout(400);
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 button[data-media-action="play"]')[0].click());
await p.waitForTimeout(800);
await p.evaluate(()=>{const v=document.getElementById('lpVideo');v.muted=true;v.play().catch(()=>{});});
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:20000});
await p.waitForTimeout(900);
const failed=await read();
assert.equal(failed.err,3,'the only link played and then lost its transfer');
assert.equal(failed.rows[0],true,'its row is marked');
assert.match(failed.qmsg,/No following media link/,'the queue card says there is nothing to advance to ('+failed.qmsg+')');
assert.doesNotMatch(failed.qmsg,/Next media link in/,'and does not count down to a link that does not exist');
assert.match(failed.line,/stopped partway/,'the player line names the failure ('+failed.line+')');
assert.match(failed.card,/stopped partway/,'and so does the card ('+failed.card+')');
// The local recovery card keeps its own advice - the Retry it offers is real, so "retry this source" is true of
// it - and the sentence about having nothing to advance to belongs to the queue card, asserted above. The two
// surfaces are allowed different words for the same state; what they may not do is claim different states.
assert.match(failed.card,/retry this source/,'the card points at the Retry it is offering ('+failed.card+')');
assert.equal(failed.retry,'on','the Retry is offered, because it is the only control left');
await p.evaluate(()=>{const rt=document.getElementById('recoveryRetry346');if(rt&&!rt.disabled)rt.click();});
await p.waitForTimeout(1500);
const after=await read();
assert.equal(after.src,'only.mp4','and it reloads that same link ('+after.src+')');
assert.ok(after.t<0.5,'from the beginning rather than a remembered number ('+after.t+'s)');
assert.equal(after.rows[0],true,'the row mark stays while the link is still the failed one');
console.log('round 8636 ok, console errors:',errors.length);
});
