const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 5820: the recovery panel carries the same skip as the box, in its own words ("Next media
// link in {n}s: <name>"), and it is a panel a person can close. Closing it mid-count and reopening
// must show the seconds the skip has reached, the same way the box does - and when the skip fires
// the panel must stop promising a countdown instead of leaving the last number behind.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-panel5820-'));
const f=path.join(dir,'c.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15:duration=4','-f','lavfi','-i','sine=frequency=440:duration=4','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
const full=fs.readFileSync(f);
await c.route('**/__bad5820.mp4',r=>r.fulfill({status:500,body:''}));
await c.route('**/__good5820.mp4',r=>r.fulfill({status:200,contentType:'video/mp4',headers:{'Accept-Ranges':'bytes'},body:full}));
const box=()=>p.evaluate(()=>document.getElementById('mediaQueueMsg347').textContent.trim());
const panel=()=>p.evaluate(()=>document.getElementById('mediaQueueRecoveryMsg349').textContent.trim());
const secs=t=>Number((t.match(/(\d+)\s*s/)||[])[1]);
const org=await p.evaluate(()=>location.origin);
await p.evaluate(o=>window.__vpMediaQueue349.replace([{url:o+'/__bad5820.mp4',name:'bad'},{url:o+'/__good5820.mp4',name:'good'}]),org);
await p.waitForTimeout(300);
await p.evaluate(()=>{['mediaQueueAuto347','mediaQueueSkip349'].forEach(id=>{const b=document.getElementById(id);if(b&&!b.checked){b.checked=true;b.dispatchEvent(new Event('change'));}});});
await p.evaluate(()=>{document.getElementById('mediaQueueRecovery349').open=true;});
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 li')[0].querySelector('button').click());
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:20000});
await p.waitForFunction(()=>/Skipping to the next queued link in \d+ sec/.test(document.getElementById('mediaQueueMsg347').textContent),null,{timeout:6000});
const box1=await box(), panel1=await panel();
assert.match(panel1,/^Next media link in \d+s: \d+\. good$/,'the panel counts the same skip in its own words ('+panel1+')');
assert.equal(secs(panel1),secs(box1),'both surfaces show the same seconds ('+box1+' / '+panel1+')');
await p.evaluate(()=>{document.getElementById('mediaQueueRecovery349').open=false;});
await p.waitForTimeout(2500);
await p.evaluate(()=>{document.getElementById('mediaQueueRecovery349').open=true;});
await p.waitForTimeout(120);
const box2=await box(), panel2=await panel();
assert.match(panel2,/^Next media link in \d+s: \d+\. good$/,'the panel still counts after a close and reopen ('+panel2+')');
assert.ok(secs(panel2)<secs(panel1),'the reopen shows the seconds the skip has reached ('+panel1+' -> '+panel2+')');
assert.equal(secs(panel2),secs(box2),'both surfaces still agree after the reopen ('+box2+' / '+panel2+')');
await p.waitForFunction(()=>/good5820/.test(document.getElementById('lpVideo').currentSrc||'')&&document.getElementById('lpVideo').readyState>=2,null,{timeout:12000});
await p.waitForTimeout(300);
const panel3=await panel();
assert.ok(!/Next media link in/.test(panel3),'once the skip fires the panel stops promising a countdown ('+panel3+')');
});
