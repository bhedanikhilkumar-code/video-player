const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 9057: the queue box dropped its own failure line when a retry worked, but it recognised the line by testing
// the text for "could not play" (round 5802). A transfer that stopped partway is a failure this module also sets,
// and its sentence contains neither of those words - so after a retry that loaded and played the same link, the box
// went on describing a transfer that had finished. The same defect 5802 fixed, still standing for the other families.
// The fix remembers the sentence as it is written and clears it only while that sentence is still the one on screen,
// so any other status the module writes in between (a stop, a Clear, the next link) takes the memory with it.
// This file drives the stopped-partway family alone; round9057b drives the empty-body family. Both fail on main, and
// each one failing on its own is what shows the fix is not just the family 5802 already knew.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-9057a-'));
const f=path.join(dir,'good.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=15','-t','5','-f','lavfi','-i','sine=frequency=440','-t','5','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart',f]);
const buf=fs.readFileSync(f);
const full={'content-type':'video/mp4','content-length':String(buf.length),'accept-ranges':'none','cache-control':'no-store'};
let good=false, asks=0;
await c.route('**/__cut9057a.mp4',r=>{
  asks++;
  return r.fulfill({status:200,headers:full,body:good?buf:buf.subarray(0,Math.floor(buf.length*0.35))});
});
const st=()=>p.evaluate(()=>{
  const t=id=>{const e=document.getElementById(id);return e?(e.textContent||'').trim():''};
  const v=document.getElementById('lpVideo');
  return {box:t('mediaQueueMsg347'),line:t('lpSessionMsg'),card:t('recoveryMsg346'),
    retryDisabled:!!document.getElementById('recoveryRetry346').disabled,
    dur:Math.round((v.duration||0)*10)/10,ready:v.readyState,err:v.error?v.error.code:null};});
await p.fill('#lpLinkIn303','https://q.test/__cut9057a.mp4');
await p.evaluate(()=>document.getElementById('mediaQueueAdd347').click());
await p.waitForTimeout(300);
await p.evaluate(()=>{document.querySelectorAll('#mediaLinkQueueRows347 button[data-media-action="play"]')[0].click();});
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:25000});
await p.waitForTimeout(1200);
let s=await st();
assert.equal(s.retryDisabled,false,'the card offers a Retry for the link that stopped partway ('+JSON.stringify(s)+')');
assert.match(s.box,/stopped partway/,'the box describes the transfer that stopped partway ('+s.box+')');
const asked=asks;
good=true;
await p.evaluate(()=>document.getElementById('recoveryRetry346').click());
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return !v.error&&v.readyState>=1&&Number.isFinite(v.duration)&&v.duration>4;},null,{timeout:20000});
await p.waitForTimeout(600);
s=await st();
assert.ok(asks>asked,'the retry asked the host again ('+asked+' -> '+asks+')');
assert.ok(s.dur>4&&s.err===null,'and the second answer plays ('+s.dur+'s, error '+s.err+')');
assert.doesNotMatch(s.box,/stopped partway/,'the box stops describing a transfer that the retry completed ('+s.box+')');
assert.doesNotMatch(s.box,/could not play/,'and does not fall back to calling it a link that could not play ('+s.box+')');
console.log('round 9057a ok, console errors:',errors.length);
});
