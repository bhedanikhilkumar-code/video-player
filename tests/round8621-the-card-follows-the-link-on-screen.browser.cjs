const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8621: with two broken links in a queue, the recovery card always describes the link on screen.
// The worry is the single-slot shape one layer over - a card or a Retry that still belongs to the link that
// just left, so the person reloads the wrong file or reads the wrong number. Pinned because it holds: the card
// reads the live source on every paint, the reload refuses when the source has changed under it, and pressing
// Retry stops the queue's countdown rather than racing it. The states driven, two links cut at different points
// so their positions differ (0:04 and 0:07):
//   1. the first link fails, the card names 0:04, the queue counts down to the second link;
//   2. Retry during that countdown: the countdown stops and the reload is the first link, not the second - the
//      person's choice wins over the timer;
//   3. the first link fails again, the queue advances by itself, and the card does not carry 0:04 onto the new
//      link - it says the new link has not played yet;
//   4. the second link plays and fails: the card names its own 0:07, and Retry reloads that link rather than the
//      one that left, starting from the beginning rather than seeking to either remembered number.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8621-'));
const f=path.join(dir,'long.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=15','-t','10','-f','lavfi','-i','sine=frequency=440','-t','10','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
const buf=fs.readFileSync(f),cut=x=>buf.subarray(0,Math.floor(buf.length*x));
await c.route('**/one.mp4',r=>r.fulfill({status:200,headers:{'content-type':'video/mp4','accept-ranges':'none','cache-control':'no-store'},body:cut(0.55)}));
await c.route('**/two.mp4',r=>r.fulfill({status:200,headers:{'content-type':'video/mp4','accept-ranges':'none','cache-control':'no-store'},body:cut(0.78)}));
const st=()=>p.evaluate(()=>{const v=document.getElementById('lpVideo');
  return {src:(v.currentSrc||v.src||'').split('/').pop(),pos:document.getElementById('recoveryPosition346').textContent.trim(),
    msg:document.getElementById('recoveryMsg346').textContent.trim(),t:Math.round((v.currentTime||0)*10)/10,
    err:v.error?v.error.code:null,qmsg:(document.getElementById('mediaQueueRecoveryMsg349')||{}).textContent};});
const seconds=s=>{const m=s.match(/0:(\d\d)/);return m?Number(m[1]):null;};
const playNow=()=>p.evaluate(()=>{const v=document.getElementById('lpVideo');v.muted=true;v.play().catch(()=>{});});
await p.evaluate(()=>{document.getElementById('localRecovery346').open=true;});
for(const id of ['mediaQueueSkip349','mediaQueueAuto347']) await p.evaluate(i=>{const e=document.getElementById(i);if(e){e.checked=true;e.dispatchEvent(new Event('change',{bubbles:true}));}},id);
for(const u of ['https://q.test/one.mp4','https://q.test/two.mp4']){await p.fill('#lpLinkIn303',u);await p.evaluate(()=>document.getElementById('mediaQueueAdd347').click());await p.waitForTimeout(300);}
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 button[data-media-action="play"]')[0].click());
await p.waitForTimeout(1100); await playNow();
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:20000});
await p.waitForTimeout(400);
const first=await st();
assert.equal(first.src,'one.mp4','the first queued link is the one playing');
assert.match(first.pos,/Last good position: 0:0[3-5]/,'the card names the first link\'s position ('+first.pos+')');
assert.match(first.qmsg,/Next media link in/,'and the queue counts down to the second link ('+first.qmsg+')');
await p.evaluate(()=>{const rt=document.getElementById('recoveryRetry346');if(rt&&!rt.disabled)rt.click();});
await p.waitForTimeout(400);
const stopped=await st();
assert.doesNotMatch(stopped.qmsg,/Next media link in/,'pressing Retry stops the queue countdown ('+stopped.qmsg+')');
assert.equal(stopped.src,'one.mp4','and the reload is the link on screen, not the next one ('+stopped.src+')');
await playNow();
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:20000});
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return /two\.mp4/.test(v.currentSrc||v.src||'');},null,{timeout:25000});
await p.waitForTimeout(400);
const moved=await st();
assert.doesNotMatch(moved.pos,/0:0[3-5]/,'the first link\'s position does not follow it onto the second ('+moved.pos+')');
assert.match(moved.pos,/has not played yet/,'the second link is described as not played ('+moved.pos+')');
await playNow();
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:25000});
await p.waitForTimeout(500);
const second=await st();
assert.match(second.pos,/Last good position: 0:0[6-8]/,'the second link names its own position ('+second.pos+')');
assert.ok(Math.abs(seconds(second.pos)-second.t)<=1.5,'and that is where it actually stopped ('+second.pos+' vs '+second.t+'s)');
await p.evaluate(()=>{const rt=document.getElementById('recoveryRetry346');if(rt&&!rt.disabled)rt.click();});
await p.waitForTimeout(1500);
const after=await st();
assert.equal(after.src,'two.mp4','Retry after the move reloads the second link ('+after.src+')');
assert.ok(after.t<0.5,'from the beginning rather than either remembered number ('+after.t+'s)');
console.log('round 8621 ok, console errors:',errors.length);
});
