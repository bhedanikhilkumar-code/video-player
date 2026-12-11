const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 5798: a queued link that fails is told to "Add another link or use Media queue recovery".
// Clearing the queue does not change the failing source, but it does change whether that source is
// a queued link - the advice was decided at the moment of failure, so both surfaces kept talking
// about a queue that no longer held the link.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-clear5798-'));
const f=path.join(dir,'c.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15:duration=4','-f','lavfi','-i','sine=frequency=440:duration=4','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
await c.route('**/__bad5798.mp4',r=>r.fulfill({status:500,body:''}));
const msg=()=>p.locator('#lpSessionMsg').evaluate(e=>e.textContent.trim());
const cardText=()=>p.locator('#recoveryMsg346').evaluate(e=>e.textContent.trim());
const T=k=>p.evaluate(k=>T(k),k);
const QUEUED='This media link could not play. Add another link or use Media queue recovery.';
const LINK='This link could not be played. Check the address or try another link.';
const org=await p.evaluate(()=>location.origin);
await p.evaluate(o=>window.__vpMediaQueue349.replace([{url:o+'/__bad5798.mp4',name:'bad'}]),org);
await p.waitForTimeout(300);
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 li')[0].querySelector('button').click());
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:20000});
await p.waitForTimeout(600);
assert.equal(await msg(),await T(QUEUED),'while it is a queued link the queue advice is right ('+JSON.stringify(await msg())+')');
await p.evaluate(()=>document.getElementById('mediaQueueClear347').click());
await p.waitForTimeout(900);
assert.equal(await p.locator('#mediaLinkQueueRows347 li').count(),0,'the queue is empty');
assert.equal(await msg(),await T(LINK),'with the queue empty the same source is just a link ('+JSON.stringify(await msg())+')');
assert.ok((await cardText()).indexOf('queue')<0,'and the card stops talking about the queue ('+JSON.stringify(await cardText())+')');
assert.deepEqual(errors,[]);
console.log('PASS clearing the queue drops the queue advice for the failing link');
});
