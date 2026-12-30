const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 5766: a queued link whose host accepts the connection and then sends nothing was answered
// with "Check the address, then retry this source" - an address the user never typed, and advice
// the queue box already gives. Round 5588 fixed exactly that wording for a queued link that fails;
// the ten second link-wait warning still had it. A queued link now hears the queue's own words.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-hang5766-'));
const f=path.join(dir,'clip.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15:duration=4','-f','lavfi','-i','sine=frequency=440:duration=4','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
const full=fs.readFileSync(f);
const QUEUEDWAIT='This queued link has not sent any media yet. The host may be slow or blocking it. Choose another link or use Media queue recovery.';
// The host accepts, says nothing for ten seconds (the warning fires), then answers.
await c.route('**/__hang5766.mp4',async r=>{ await new Promise(x=>setTimeout(x,14000)); await r.fulfill({status:200,contentType:'video/mp4',headers:{'Accept-Ranges':'bytes'},body:full}); });
await c.route('**/__good5766.mp4',r=>r.fulfill({status:200,contentType:'video/mp4',headers:{'Accept-Ranges':'bytes'},body:full}));
const msg=()=>p.locator('#lpSessionMsg').evaluate(e=>e.textContent);
const cardText=()=>p.locator('#recoveryMsg346').evaluate(e=>e.textContent);
const T=k=>p.evaluate(k=>T(k),k);
const org=await p.evaluate(()=>location.origin);
await p.evaluate(o=>window.__vpMediaQueue349.replace([{url:o+'/__hang5766.mp4',name:'slow clip'},{url:o+'/__good5766.mp4',name:'good clip'}]),org);
await p.waitForTimeout(200);
await p.evaluate(()=>{const b=document.getElementById('mediaQueueAuto347');if(b&&!b.checked){b.checked=true;b.dispatchEvent(new Event('change'));}});
await p.evaluate(()=>{const b=document.getElementById('mediaQueueSkip349');if(b&&!b.checked){b.checked=true;b.dispatchEvent(new Event('change'));}});
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 li button')[0].click());
await p.waitForFunction(()=>document.getElementById('lpVideo').dataset.linkwait5560==='no-media',null,{timeout:20000});
await p.waitForTimeout(400);
const line=await msg();
assert.equal(line,await T(QUEUEDWAIT),'a queued link that never answers gets the queue advice ('+JSON.stringify(line)+')');
assert.ok(line.indexOf('address')<0,'not advice to check an address the user never typed ('+JSON.stringify(line)+')');
assert.equal(await cardText(),await T(QUEUEDWAIT),'the card says the same ('+JSON.stringify(await cardText())+')');
// The warning is a warning: once the media arrives the line steps aside.
await p.waitForFunction(()=>document.getElementById('lpVideo').readyState>=2,null,{timeout:20000});
await p.waitForTimeout(600);
assert.ok((await msg()).indexOf('not sent any media')<0,'the line goes once the media arrives ('+JSON.stringify(await msg())+')');
assert.deepEqual(errors,[]);
console.log('PASS a queued link that never answers gives the queue advice');
});
