const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 5769: a queued link that fails was answered on the player's own line with the queue's
// advice (round 5588), but the recovery card right above it still said "Check the address, then
// retry this source" - an address the user never typed. The card now gives the queue's words too.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-qcard5769-'));
const f=path.join(dir,'clip.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15:duration=4','-f','lavfi','-i','sine=frequency=440:duration=4','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
const full=fs.readFileSync(f);
const QUEUEFAIL='This queued link could not be played. Choose another link or use Media queue recovery.';
await c.route('**/__bad5769.mp4',r=>r.fulfill({status:500,body:''}));
await c.route('**/__good5769.mp4',r=>r.fulfill({status:200,contentType:'video/mp4',headers:{'Accept-Ranges':'bytes'},body:full}));
const cardText=()=>p.locator('#recoveryMsg346').evaluate(e=>e.textContent.trim());
const msg=()=>p.locator('#lpSessionMsg').evaluate(e=>e.textContent);
const T=k=>p.evaluate(k=>T(k),k);
const org=await p.evaluate(()=>location.origin);
await p.evaluate(o=>window.__vpMediaQueue349.replace([{url:o+'/__bad5769.mp4',name:'bad clip'},{url:o+'/__good5769.mp4',name:'good clip'}]),org);
await p.waitForTimeout(200);
await p.evaluate(()=>{const b=document.getElementById('mediaQueueAuto347');if(b&&!b.checked){b.checked=true;b.dispatchEvent(new Event('change'));}});
await p.evaluate(()=>{const b=document.getElementById('mediaQueueSkip349');if(b&&!b.checked){b.checked=true;b.dispatchEvent(new Event('change'));}});
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 li button')[0].click());
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return v.error;},null,{timeout:15000});
await p.waitForTimeout(400);
const card=await cardText();
assert.equal(card,await T(QUEUEFAIL),'a queued link that fails gets the queue advice on the card too ('+JSON.stringify(card)+')');
assert.ok(card.indexOf('address')<0,'not advice to check an address the user never typed ('+JSON.stringify(card)+')');
assert.equal(await msg(),await T('This media link could not play. Choose another link or use Media queue recovery.'),'the player line and the card agree');
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return v.readyState>=2&&!/bad5769/.test(v.currentSrc||v.src);},null,{timeout:25000});
await p.waitForTimeout(800);
assert.ok((await cardText()).indexOf('could not be played')<0,'the card follows the next queued link ('+JSON.stringify(await cardText())+')');
assert.deepEqual(errors,[]);
console.log('PASS a queued link that fails gets the queue advice on the card');
});
