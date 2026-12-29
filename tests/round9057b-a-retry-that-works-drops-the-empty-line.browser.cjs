const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 9057b: the same defect as round9057, in the family whose sentence says the body came back empty. Round 5802's
// clear looked for "could not play" in the box's status, so an empty-body line - which the queue module sets itself -
// survived a retry that loaded and played the link. This file drives that family alone, so the fix cannot be just the
// one family the old text test knew: it fails on main at the assertion that the box stops describing the empty body.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-9057b-'));
const f=path.join(dir,'good.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=15','-t','5','-f','lavfi','-i','sine=frequency=440','-t','5','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart',f]);
const buf=fs.readFileSync(f);
const full={'content-type':'video/mp4','content-length':String(buf.length),'accept-ranges':'none','cache-control':'no-store'};
let good=false, asks=0;
await c.route('**/__empty9057b.mp4',r=>{
  asks++;
  return r.fulfill({status:200,headers:good?full:{'content-type':'video/mp4','content-length':'0','cache-control':'no-store'},body:good?buf:''});
});
const st=()=>p.evaluate(()=>{
  const t=id=>{const e=document.getElementById(id);return e?(e.textContent||'').trim():''};
  const v=document.getElementById('lpVideo');
  return {box:t('mediaQueueMsg347'),line:t('lpSessionMsg'),card:t('recoveryMsg346'),
    retryDisabled:!!document.getElementById('recoveryRetry346').disabled,
    dur:Math.round((v.duration||0)*10)/10,ready:v.readyState,err:v.error?v.error.code:null};});
await p.fill('#lpLinkIn303','https://q.test/__empty9057b.mp4');
await p.evaluate(()=>document.getElementById('mediaQueueAdd347').click());
await p.waitForTimeout(300);
await p.evaluate(()=>{document.querySelectorAll('#mediaLinkQueueRows347 button[data-media-action="play"]')[0].click();});
await p.waitForFunction(()=>/came back empty/i.test(document.getElementById('mediaQueueMsg347').textContent),null,{timeout:25000});
await p.waitForTimeout(600);
let s=await st();
assert.equal(s.retryDisabled,false,'the card offers a Retry for the empty body ('+JSON.stringify(s)+')');
assert.match(s.box,/came back empty/,'the box describes the empty body ('+s.box+')');
const asked=asks;
good=true;
await p.evaluate(()=>document.getElementById('recoveryRetry346').click());
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return !v.error&&v.readyState>=1&&Number.isFinite(v.duration)&&v.duration>4;},null,{timeout:20000});
await p.waitForTimeout(600);
s=await st();
assert.ok(asks>asked,'the retry asked the host again ('+asked+' -> '+asks+')');
assert.ok(s.dur>4&&s.err===null,'and the second answer plays ('+s.dur+'s, error '+s.err+')');
assert.doesNotMatch(s.box,/came back empty/,'the box stops describing a body the retry filled ('+s.box+')');
assert.doesNotMatch(s.box,/could not play/,'and does not fall back to calling it a link that could not play ('+s.box+')');
console.log('round 9057b ok, console errors:',errors.length);
});
