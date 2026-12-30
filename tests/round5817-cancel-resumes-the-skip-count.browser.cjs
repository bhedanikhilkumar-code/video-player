const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 5817: the box counts the skip down, so pressing Retry inside that count and then Cancel is
// a detour inside a window the person was already shown - the skip has to carry on with the seconds
// it had, not start a fresh eight that contradicts what the box just said. When those seconds ran out
// during the detour there is no number left to show, so the box says it is skipping now and the skip
// fires on the next tick.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-detour5817-'));
const f=path.join(dir,'c.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15:duration=4','-f','lavfi','-i','sine=frequency=440:duration=4','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
const full=fs.readFileSync(f);
const ok=r=>r.fulfill({status:200,contentType:'video/mp4',headers:{'Accept-Ranges':'bytes'},body:full});
let badN=0;
await c.route('**/__bad5817.mp4',async r=>{badN++;if(badN===1)return r.fulfill({status:500,body:''});await new Promise(s=>setTimeout(s,3000));return r.fulfill({status:500,body:''});});
await c.route('**/__good5817.mp4',ok);
const qmsg=()=>p.evaluate(()=>document.getElementById('mediaQueueMsg347').textContent.trim());
const secs=t=>Number((t.match(/(\d+)\s*sec/)||[])[1]);
const org=await p.evaluate(()=>location.origin);
const arm=async url=>{
  await p.evaluate(o=>window.__vpMediaQueue349.replace([{url:o+'/__bad5817.mp4',name:'bad'},{url:o+'/__good5817.mp4',name:'good'}]),org);
};
await arm();
await p.waitForTimeout(300);
await p.evaluate(()=>{['mediaQueueAuto347','mediaQueueSkip349'].forEach(id=>{const b=document.getElementById(id);if(b&&!b.checked){b.checked=true;b.dispatchEvent(new Event('change'));}});});
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 li')[0].querySelector('button').click());
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:20000});
await p.waitForFunction(()=>{const m=document.getElementById('mediaQueueMsg347').textContent;return /Skipping to the next queued link in \d+ sec/.test(m)&&Number((m.match(/(\d+)\s*sec/)||[])[1])<=5;},null,{timeout:8000});
const before=await qmsg();
const n1=secs(before);
await p.evaluate(()=>document.getElementById('recoveryRetry346').click());
await p.waitForTimeout(900);
const during=await qmsg();
assert.ok(!/Skipping to the next queued link/.test(during),'the count is dropped while the retry runs ('+during+')');
const after=await p.evaluate(()=>{document.getElementById('recoveryCancel346').click();return document.getElementById('mediaQueueMsg347').textContent.trim();});
assert.match(after,/Skipping to the next queued link in \d+ sec/,'cancelling resumes the skip countdown ('+after+')');
assert.ok(secs(after)<8,'the resumed count is not a fresh eight ('+before+' -> '+after+')');
assert.ok(secs(after)<=n1,'the resumed count picks up the seconds that were left ('+before+' -> '+after+')');
await p.waitForFunction(()=>/good5817/.test(document.getElementById('lpVideo').currentSrc||'')&&document.getElementById('lpVideo').readyState>=2,null,{timeout:20000});
});
