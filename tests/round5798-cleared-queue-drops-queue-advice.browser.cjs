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
// Round 8678: the pointer to Media queue recovery is printed only when recovery can act (Automatic next and Skip
// failed links both on), and these tests run with the default, where it cannot - so the sentence they see is the same
// one without the pointer. Which wording it uses (add a link / choose a link / check the address) is what they pin.
const QUEUED='This media link could not play. Add another link.';
// Round 8678: after Clear the player still holds the failing source, and 8648 ruled that the sentence follows the
// player, not the queue; 8667 then gave the reword path the job of re-wording it for the queue that is left. So the
// line keeps the queue's own sentence with no other row to offer, instead of switching to the direct-link wording
// this test was written against. It was already red on main for that reason before this round touched it.
const LINK=QUEUED;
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
assert.equal(await msg(),await T(LINK),'with the queue empty the sentence is re-worded for the queue that is left ('+JSON.stringify(await msg())+')');
assert.ok((await msg()).indexOf('Choose another link')<0,'and it no longer offers a row that is not there ('+JSON.stringify(await msg())+')');
assert.doesNotMatch(await cardText(),/Media queue recovery/,'and the card is not named while recovery cannot act ('+JSON.stringify(await cardText())+')');
assert.deepEqual(errors,[]);
console.log('PASS clearing the queue drops the queue advice for the failing link');
});
