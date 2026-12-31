const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 5803: a queued link that fails, retried and failing again. Round 5587 settled that a reload
// that fails says so on both surfaces, but the queue advice came back on the player's line while the
// card said the reload failed - two surfaces describing the same source differently, and the line
// the user reads first dropping the fact that they had already pressed Retry.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-refail5803-'));
const f=path.join(dir,'c.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15:duration=4','-f','lavfi','-i','sine=frequency=440:duration=4','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
const full=fs.readFileSync(f);
await c.route('**/__bad5803.mp4',r=>r.fulfill({status:500,body:''}));
await c.route('**/__good5803.mp4',r=>r.fulfill({status:200,contentType:'video/mp4',headers:{'Accept-Ranges':'bytes'},body:full}));
const line=()=>p.locator('#lpSessionMsg').evaluate(e=>e.textContent.trim());
const cardText=()=>p.locator('#recoveryMsg346').evaluate(e=>e.textContent.trim());
const T=k=>p.evaluate(k=>T(k),k);
const RELOADFAIL='The reload failed. This source is still not playable.';
const org=await p.evaluate(()=>location.origin);
await p.evaluate(o=>window.__vpMediaQueue349.replace([{url:o+'/__bad5803.mp4',name:'bad'},{url:o+'/__good5803.mp4',name:'good'}]),org);
await p.waitForTimeout(300);
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 li')[0].querySelector('button').click());
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:20000});
await p.waitForTimeout(500);
await p.evaluate(()=>document.getElementById('recoveryRetry346').click());
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return v.dataset.retrystate!=='pending'&&!!v.error;},null,{timeout:20000});
await p.waitForTimeout(900);
assert.equal(await cardText(),await T(RELOADFAIL),'the card says the reload failed ('+JSON.stringify(await cardText())+')');
assert.equal(await line(),await T(RELOADFAIL),'and the player line says the same ('+JSON.stringify(await line())+')');
assert.deepEqual(errors,[]);
console.log('PASS a failed retry of a queued link reads the same on both surfaces');
});
