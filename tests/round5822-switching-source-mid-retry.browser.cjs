const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 5822: pressing Retry and then switching to another queued link used to leave the retry's
// countdown behind. Now the retry stops when the source changes, and the skip deadline stashed for
// the first link must not follow the second one - the new failure gets its own eight seconds, and
// the card names the new link's failure rather than the old retry.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-switch5822-'));
const f=path.join(dir,'c.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15:duration=4','-f','lavfi','-i','sine=frequency=440:duration=4','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
const full=fs.readFileSync(f);
await c.route('**/__badA5822.mp4',async r=>{await new Promise(s=>setTimeout(s,12000));return r.fulfill({status:500,body:''});});
await c.route('**/__badB5822.mp4',r=>r.fulfill({status:500,body:''}));
await c.route('**/__good5822.mp4',r=>r.fulfill({status:200,contentType:'video/mp4',headers:{'Accept-Ranges':'bytes'},body:full}));
const box=()=>p.evaluate(()=>document.getElementById('mediaQueueMsg347').textContent.trim());
const card=()=>p.evaluate(()=>document.getElementById('recoveryMsg346').textContent.trim());
const secs=t=>Number((t.match(/(\d+)\s*sec/)||[])[1]);
const org=await p.evaluate(()=>location.origin);
await p.evaluate(o=>window.__vpMediaQueue349.replace([{url:o+'/__badA5822.mp4',name:'badA'},{url:o+'/__badB5822.mp4',name:'badB'},{url:o+'/__good5822.mp4',name:'good'}]),org);
await p.waitForTimeout(300);
await p.evaluate(()=>{['mediaQueueAuto347','mediaQueueSkip349'].forEach(id=>{const b=document.getElementById(id);if(b&&!b.checked){b.checked=true;b.dispatchEvent(new Event('change'));}});});
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 li')[0].querySelector('button').click());
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return !!v.error&&/badA5822/.test(v.currentSrc||'');},null,{timeout:25000});
await p.waitForFunction(()=>/Skipping to the next queued link in \d+ sec/.test(document.getElementById('mediaQueueMsg347').textContent),null,{timeout:6000});
await p.evaluate(()=>{document.getElementById('localRecovery346').open=true;});
await p.evaluate(()=>document.getElementById('recoveryRetry346').click());
await p.waitForFunction(()=>/Reloading this source\.\.\. \(\d+ sec left\)/.test(document.getElementById('recoveryMsg346').textContent),null,{timeout:6000});
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 li')[1].querySelector('button').click());
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return !!v.error&&/badB5822/.test(v.currentSrc||'');},null,{timeout:15000});
await p.waitForFunction(()=>/Skipping to the next queued link in \d+ sec/.test(document.getElementById('mediaQueueMsg347').textContent),null,{timeout:6000});
const b=await box(), c1=await card();
assert.ok(secs(b)>=6,'the second link gets its own countdown, not what was left of the first ('+b+')');
assert.ok(!/Reloading this source/.test(c1),'the old retry countdown is gone from the card ('+c1+')');
assert.match(c1,/This queued link could not be played/,'the card names the new link\'s failure ('+c1+')');
await p.waitForFunction(()=>/good5822/.test(document.getElementById('lpVideo').currentSrc||'')&&document.getElementById('lpVideo').readyState>=2,null,{timeout:12000});
});
