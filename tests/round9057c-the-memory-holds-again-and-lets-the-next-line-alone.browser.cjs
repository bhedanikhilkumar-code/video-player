const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 9057c: what the remembered sentence can get wrong, asked for after the first two files proved the clear works
// once. Two states:
//   1. the same failure twice in a row - fail, retry, succeed, fail again with the identical sentence, retry, succeed.
//      The memory has to be written again by the second failure, not spent by the first clear.
//   2. a success followed by a different failure - the empty body after the stopped transfer. The sentence that was
//      cleared must not reach forward and wipe the new one, and the new one must still clear on its own retry.
// Both are states where a flag that never resets, or a memory that is only written once, would look right in the
// single-cycle test and be wrong here.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-9057c-'));
const f=path.join(dir,'good.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=15','-t','5','-f','lavfi','-i','sine=frequency=440','-t','5','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart',f]);
const buf=fs.readFileSync(f);
const full={'content-type':'video/mp4','content-length':String(buf.length),'accept-ranges':'none','cache-control':'no-store'};
let cutGood=false, emptyGood=false;
await c.route('**/__cut9057c.mp4',r=>r.fulfill({status:200,headers:full,body:cutGood?buf:buf.subarray(0,Math.floor(buf.length*0.35))}));
await c.route('**/__empty9057c.mp4',r=>r.fulfill({status:200,headers:emptyGood?full:{'content-type':'video/mp4','content-length':'0','cache-control':'no-store'},body:emptyGood?buf:''}));
const box=()=>p.evaluate(()=>{const e=document.getElementById('mediaQueueMsg347');const v=document.getElementById('lpVideo');
  return {box:(e.textContent||'').trim(),dur:Math.round((v.duration||0)*10)/10,err:v.error?v.error.code:null};});
const plays=()=>p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return !v.error&&v.readyState>=1&&Number.isFinite(v.duration)&&v.duration>4;},null,{timeout:20000});
const playRow=n=>p.evaluate(i=>{document.querySelectorAll('#mediaLinkQueueRows347 button[data-media-action="play"]')[i].click();},n);
const retry=()=>p.evaluate(()=>document.getElementById('recoveryRetry346').click());
async function addRow(url){
  await p.fill('#lpLinkIn303',url);
  await p.evaluate(()=>document.getElementById('mediaQueueAdd347').click());
  await p.waitForTimeout(250);
}
await addRow('https://q.test/__cut9057c.mp4');
await addRow('https://q.test/__empty9057c.mp4');
// First failure: the transfer stops partway, then a retry the host answers in full.
await playRow(0);
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:25000});
await p.waitForTimeout(1200);
let s=await box();
assert.match(s.box,/stopped partway/,'the box describes the first failure ('+s.box+')');
const firstLine=s.box;
cutGood=true;
await retry();
await plays();
await p.waitForTimeout(600);
s=await box();
assert.doesNotMatch(s.box,/stopped partway/,'the first retry drops the line ('+s.box+')');
// Second failure: the identical sentence, written again after the clear.
cutGood=false;
await playRow(0);
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:25000});
await p.waitForTimeout(1200);
s=await box();
assert.equal(s.box,firstLine,'the same failure says the same sentence the second time ('+s.box+')');
cutGood=true;
await retry();
await plays();
await p.waitForTimeout(600);
s=await box();
assert.doesNotMatch(s.box,/stopped partway/,'and the second retry drops it too - the memory was written again ('+s.box+')');
// Third state: a different failure after a success, which the cleared sentence must not reach into.
await playRow(1);
await p.waitForFunction(()=>/came back empty/i.test(document.getElementById('mediaQueueMsg347').textContent),null,{timeout:25000});
await p.waitForTimeout(900);
s=await box();
assert.match(s.box,/came back empty/,'the different failure gets its own sentence ('+s.box+')');
await p.waitForTimeout(900);
s=await box();
assert.match(s.box,/came back empty/,'and it is still there while nothing has retried it ('+s.box+')');
emptyGood=true;
await retry();
await plays();
await p.waitForTimeout(600);
s=await box();
assert.doesNotMatch(s.box,/came back empty/,'its own retry clears it ('+s.box+')');
assert.doesNotMatch(s.box,/stopped partway/,'and the earlier sentence does not come back with it ('+s.box+')');
console.log('round 9057c ok, console errors:',errors.length);
});
