const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 5770: a queued link that fails is told to "Choose another link", but when it is the only
// row in the queue there is no other row to choose - the Next button is disabled and the queue is
// empty of anything else. Round 5574 fixed the same advice for files (do not offer a next file
// that does not exist); the queue's own line and card now say "Add another link" instead.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-last5770-'));
const f=path.join(dir,'clip.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15:duration=4','-f','lavfi','-i','sine=frequency=440:duration=4','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
const full=fs.readFileSync(f);
// Round 8678: the pointer to Media queue recovery is printed only when recovery can act (Automatic next and Skip
// failed links both on), and these tests run with the default, where it cannot - so the sentence they see is the same
// one without the pointer. Which wording it uses (add a link / choose a link / check the address) is what they pin.
const LINELAST='This media link could not play. Add another link.';
const CARDLAST='This queued link could not be played. Add another link.';
const LINEHASNEXT='This media link could not play. Choose another link.';
await c.route('**/__bad5770.mp4',r=>r.fulfill({status:500,body:''}));
await c.route('**/__good5770.mp4',r=>r.fulfill({status:200,contentType:'video/mp4',headers:{'Accept-Ranges':'bytes'},body:full}));
const msg=()=>p.locator('#lpSessionMsg').evaluate(e=>e.textContent);
const cardText=()=>p.locator('#recoveryMsg346').evaluate(e=>e.textContent.trim());
const T=k=>p.evaluate(k=>T(k),k);
const org=await p.evaluate(()=>location.origin);
// 1. the only row in the queue fails
await p.evaluate(o=>window.__vpMediaQueue349.replace([{url:o+'/__bad5770.mp4',name:'bad clip'}]),org);
await p.waitForTimeout(200);
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 li button')[0].click());
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return v.error;},null,{timeout:15000});
await p.waitForTimeout(500);
assert.equal(await msg(),await T(LINELAST),'with no other row, the line says to add one ('+JSON.stringify(await msg())+')');
assert.equal(await cardText(),await T(CARDLAST),'and the card says the same ('+JSON.stringify(await cardText())+')');
assert.ok((await cardText()).indexOf('Choose another link')<0,'it does not offer a link that does not exist');
// 2. a following row exists, so choosing another link is real advice again
await p.evaluate(o=>window.__vpMediaQueue349.replace([{url:o+'/__bad5770.mp4',name:'bad clip'},{url:o+'/__good5770.mp4',name:'good clip'}]),org);
await p.waitForTimeout(300);
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 li button')[0].click());
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return v.error;},null,{timeout:15000});
await p.waitForTimeout(500);
assert.equal(await msg(),await T(LINEHASNEXT),'with a following row the line offers it ('+JSON.stringify(await msg())+')');
assert.deepEqual(errors,[]);
console.log('PASS a queued failure with no next row says to add one');
});
