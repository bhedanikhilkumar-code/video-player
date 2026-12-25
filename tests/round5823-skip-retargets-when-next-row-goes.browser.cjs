const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 5823: the countdown promises "the next queued link", and the next row can be removed while
// it counts. The skip has to follow the queue as it is now, not the row that was next when the
// countdown started - otherwise it opens a link the person just deleted. The panel names the link
// it will open, so that is where a stale target would show first.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-retarget5823-'));
const f=path.join(dir,'c.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15:duration=4','-f','lavfi','-i','sine=frequency=440:duration=4','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
const full=fs.readFileSync(f);
await c.route('**/__badA5823.mp4',r=>r.fulfill({status:500,body:''}));
await c.route('**/__badB5823.mp4',r=>r.fulfill({status:500,body:''}));
await c.route('**/__good5823.mp4',r=>r.fulfill({status:200,contentType:'video/mp4',headers:{'Accept-Ranges':'bytes'},body:full}));
const box=()=>p.evaluate(()=>document.getElementById('mediaQueueMsg347').textContent.trim());
const panel=()=>p.evaluate(()=>document.getElementById('mediaQueueRecoveryMsg349').textContent.trim());
const org=await p.evaluate(()=>location.origin);
await p.evaluate(o=>window.__vpMediaQueue349.replace([{url:o+'/__badA5823.mp4',name:'badA'},{url:o+'/__badB5823.mp4',name:'badB'},{url:o+'/__good5823.mp4',name:'good'}]),org);
await p.waitForTimeout(300);
await p.evaluate(()=>{['mediaQueueAuto347','mediaQueueSkip349'].forEach(id=>{const b=document.getElementById(id);if(b&&!b.checked){b.checked=true;b.dispatchEvent(new Event('change'));}});});
await p.evaluate(()=>{document.getElementById('mediaQueueRecovery349').open=true;});
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 li')[0].querySelector('button').click());
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return !!v.error&&/badA5823/.test(v.currentSrc||'');},null,{timeout:20000});
await p.waitForFunction(()=>/Skipping to the next queued link in \d+ sec/.test(document.getElementById('mediaQueueMsg347').textContent),null,{timeout:6000});
const before=await panel();
assert.match(before,/^Next media link in \d+s: \d+\. badB$/,'the countdown names the row that is next now ('+before+')');
const removed=await p.evaluate(()=>{const li=document.querySelectorAll('#mediaLinkQueueRows347 li')[1];const b=[...li.querySelectorAll('button')].find(x=>/Remove/i.test(x.textContent));if(!b)return false;b.click();return true;});
assert.ok(removed,'the next row has a Remove control');
await p.waitForTimeout(600);
const after=await panel();
assert.match(after,/^Next media link in \d+s: \d+\. good$/,'removing the next row retargets the countdown ('+before+' -> '+after+')');
assert.match(await box(),/Skipping to the next queued link in \d+ sec/,'the box keeps counting through the removal');
await p.waitForFunction(()=>/good5823/.test(document.getElementById('lpVideo').currentSrc||'')&&document.getElementById('lpVideo').readyState>=2,null,{timeout:12000});
const rows=await p.evaluate(()=>[...document.querySelectorAll('#mediaLinkQueueRows347 li')].map(li=>li.dataset.mediaUrl.split('/').pop()));
assert.deepEqual(rows,['__badA5823.mp4','__good5823.mp4'],'the removed row did not come back');
});
