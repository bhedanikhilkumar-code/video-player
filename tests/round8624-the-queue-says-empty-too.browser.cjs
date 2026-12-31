const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8624: a queued link that came back empty says so on every surface, and the queue keeps a route open.
// Round 9056: this guard had been red on main since 8676. That round reversed 8622's "disable the Retry for an empty
// body" and rewrote 8622's own header to say so, but this test kept the old expectation, so the suite carried a red
// guard that contradicted 8677 - which asserts the same Retry is live. Nothing in the app changed here: the
// expectation moved to the behaviour 8676 established, and the rest of this test still holds as written.
// 8622 fixed the local recovery card for a typed link; this drives the queued form and pins that the queue's
// own surfaces already agree with it. Pinned, not fixed, because nothing here is false.
// The surfaces checked, all on a queued link that answers 200 with a zero-byte body:
//   - the player line, which names the empty body;
//   - the local recovery card, which names it in the same words and keeps a Retry, which round 8676 made live for
//     this state: the bytes behind an address can change, which is the whole reason a link keeps a Retry;
//   - the queue's recovery card, which counts down to the next link instead of claiming the link could not play;
//   - the toast region, which stays silent rather than announcing a failure;
// then the queue advances to a link whose transfer is cut, and both surfaces switch to that link's own sentence.
// Why this needed a test rather than a read: there are four places in this file that build a sentence about a
// failure - the player line's own chain, the recovery card's own chain, the queue module's status strings, and
// literal toast() calls - and only the two reload/gave-up sentences are shared helpers. The empty fact is
// written out three times. Agreement here is a coincidence of three separate builders, so it is worth a guard.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8624-'));
const f=path.join(dir,'long.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=15','-t','10','-f','lavfi','-i','sine=frequency=440','-t','10','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
const buf=fs.readFileSync(f);
await c.route('**/empty.mp4',r=>r.fulfill({status:200,headers:{'content-type':'video/mp4','content-length':'0','cache-control':'no-store'},body:''}));
await c.route('**/cut.mp4',r=>r.fulfill({status:200,headers:{'content-type':'video/mp4','accept-ranges':'none','cache-control':'no-store'},body:buf.subarray(0,Math.floor(buf.length*0.55))}));
const st=()=>p.evaluate(()=>{const v=document.getElementById('lpVideo');
  return {src:(v.currentSrc||v.src||'').split('/').pop(),
    line:(document.getElementById('lpSessionMsg')||{}).textContent||'',
    lcard:document.getElementById('recoveryMsg346').textContent.trim(),
    lretry:document.getElementById('recoveryRetry346').disabled?'off':'on',
    qmsg:(document.getElementById('mediaQueueRecoveryMsg349')||{}).textContent||'',
    toast:(document.getElementById('vpToast')||{}).textContent||'',
    t:Math.round((v.currentTime||0)*10)/10,err:v.error?v.error.code:null,empty:v.dataset.empty8608||''};});
await p.evaluate(()=>{document.getElementById('localRecovery346').open=true;});
for(const id of ['mediaQueueSkip349','mediaQueueAuto347']) await p.evaluate(i=>{const e=document.getElementById(i);if(e){e.checked=true;e.dispatchEvent(new Event('change',{bubbles:true}));}},id);
for(const u of ['https://q.test/empty.mp4','https://q.test/cut.mp4']){await p.fill('#lpLinkIn303',u);await p.evaluate(()=>document.getElementById('mediaQueueAdd347').click());await p.waitForTimeout(300);}
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 button[data-media-action="play"]')[0].click());
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:20000});
await p.waitForTimeout(900);
const empty=await st();
assert.equal(empty.src,'empty.mp4','the queued empty link is the one playing');
assert.equal(empty.empty,'1','the app knows its body came back empty');
assert.match(empty.line,/came back empty/,'the player line names the empty body ('+empty.line+')');
assert.match(empty.lcard,/came back empty/,'the card names it in the same words ('+empty.lcard+')');
assert.doesNotMatch(empty.lcard,/host may also block|could not be played/,'and neither blames the format or the host ('+empty.lcard+')');
assert.equal(empty.lretry,'on','the card keeps the Retry round 8676 made live, because a host can answer differently');
assert.doesNotMatch(empty.qmsg,/could not play/,'the queue card does not call the empty link one that could not play ('+empty.qmsg+')');
assert.match(empty.qmsg,/Next media link in/,'it counts down to the next link, which is the route that works ('+empty.qmsg+')');
assert.doesNotMatch(empty.toast,/could not play|failed/,'and no toast announces a failure that did not happen ('+empty.toast+')');
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return /cut\.mp4/.test(v.currentSrc||v.src||'');},null,{timeout:25000});
await p.waitForTimeout(400);
await p.evaluate(()=>{const v=document.getElementById('lpVideo');v.muted=true;v.play().catch(()=>{});});
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:25000});
await p.waitForTimeout(500);
const cut=await st();
assert.equal(cut.src,'cut.mp4','the queue moved to the next link');
assert.doesNotMatch(cut.line,/came back empty/,'the empty sentence does not follow it ('+cut.line+')');
assert.match(cut.line,/stopped partway/,'the new link gets its own sentence ('+cut.line+')');
assert.match(cut.lcard,/stopped partway/,'and so does the card ('+cut.lcard+')');
assert.equal(cut.lretry,'on','with a Retry that can act on it ('+cut.lretry+')');
console.log('round 8624 ok, console errors:',errors.length);
});
