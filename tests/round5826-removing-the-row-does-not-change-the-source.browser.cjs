const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 5826: removing the row that is open told the user "The source changed. Pick a queued link to
// continue." Nothing about the source changed - the player still holds that link, and while a retry is
// running the card above is counting a reload of exactly that source. Two surfaces disagreed about
// whether the source changed, and the box was the one that was wrong.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-remove5826-'));
const f=path.join(dir,'c.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15:duration=4','-f','lavfi','-i','sine=frequency=440:duration=4','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
const full=fs.readFileSync(f);
let n=0;
await c.route('**/__badA5826.mp4',async r=>{n++;if(n===1)return r.fulfill({status:500,body:''});await new Promise(s=>setTimeout(s,3000));return r.fulfill({status:200,contentType:'video/mp4',headers:{'Accept-Ranges':'bytes'},body:full});});
const box=()=>p.evaluate(()=>document.getElementById('mediaQueueMsg347').textContent.trim());
const card=()=>p.evaluate(()=>document.getElementById('recoveryMsg346').textContent.trim());
const org=await p.evaluate(()=>location.origin);
await p.evaluate(o=>window.__vpMediaQueue349.replace([{url:o+'/__badA5826.mp4',name:'badA'}]),org);
await p.waitForTimeout(300);
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 li')[0].querySelector('button').click());
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return !!v.error&&/badA5826/.test(v.currentSrc||'');},null,{timeout:20000});
await p.evaluate(()=>{document.getElementById('localRecovery346').open=true;});
await p.evaluate(()=>document.getElementById('recoveryRetry346').click());
await p.waitForFunction(()=>/Reloading this source\.\.\. \(\d+ sec left\)/.test(document.getElementById('recoveryMsg346').textContent),null,{timeout:6000});
const removed=await p.evaluate(()=>{const li=document.querySelectorAll('#mediaLinkQueueRows347 li')[0];if(!li)return false;const b=[...li.querySelectorAll('button')].find(x=>/Remove/i.test(x.textContent));if(!b)return false;b.click();return true;});
assert.ok(removed,'the open row has a Remove control');
await p.waitForTimeout(400);
const b1=await box(), c1=await card();
assert.ok(!/The source changed/.test(b1),'removing the row does not claim the source changed ('+b1+')');
assert.equal(b1,'This link was removed from the queue. The player still holds it.');
assert.match(c1,/Reloading this source\.\.\. \(\d+ sec left\)/,'the retry carries on and the card keeps counting ('+c1+')');
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return v.readyState>=2&&!v.error;},null,{timeout:15000});
await p.waitForTimeout(300);
assert.match(await card(),/Source reloaded/,'the retry finishes and says so');
});
