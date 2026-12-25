const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 5843: three ways a link can fail, and what the app can honestly say about each. A 404 and a page
// of HTML both reach the media element as the same decode failure, so both get the same sentence - that is
// the element's limit, not a wording bug, and this test records it so nobody later "fixes" a distinction
// the app cannot make. A link that never answers is different: the app knows nothing arrived, says so,
// names the host as the likely reason, and keeps saying it.
await c.route('**/__404_5843.mp4',r=>r.fulfill({status:404,body:'nope'}));
await c.route('**/__html_5843.mp4',r=>r.fulfill({status:200,contentType:'text/html',body:'<html><body>not a video</body></html>'}));
await c.route('**/__hang_5843.mp4',r=>{});
const card=()=>p.evaluate(()=>document.getElementById('recoveryMsg346').textContent.trim());
const line=()=>p.evaluate(()=>document.getElementById('lpSessionMsg').textContent.trim());
const org=await p.evaluate(()=>location.origin);
const open=async name=>{await p.evaluate(o=>window.__vpMediaQueue349.replace([{url:o,name:'x'}]),org+'/'+name);await p.waitForTimeout(300);await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 li')[0].querySelector('button').click());};
await open('__404_5843.mp4');
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:20000});
await p.waitForTimeout(400);
assert.equal(await p.evaluate(()=>document.getElementById('lpVideo').error.code),4,'a 404 reaches the element as a decode failure');
const c404=await card();
assert.match(c404,/This queued link could not be played/,'a 404 gets the queued-link sentence ('+c404+')');
await open('__html_5843.mp4');
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return !!v.error&&/html_5843/.test(v.currentSrc||'');},null,{timeout:20000});
await p.waitForTimeout(400);
assert.equal(await p.evaluate(()=>document.getElementById('lpVideo').error.code),4,'a page of HTML also reaches it as a decode failure');
assert.equal(await card(),c404,'so it gets the same sentence - the app cannot tell them apart, and does not pretend to');
await open('__hang_5843.mp4');
await p.waitForFunction(()=>/has not sent any media yet/.test(document.getElementById('recoveryMsg346').textContent),null,{timeout:20000});
const cHang=await card();
assert.match(cHang,/The host may be slow or blocking it/,'a link that never answers names the likely reason ('+cHang+')');
assert.ok(!/could not be played/.test(cHang),'and does not claim it failed to play when nothing arrived');
assert.equal(await p.evaluate(()=>document.getElementById('localRecovery346').open),true,'the card opens for it, so the Retry it names is reachable');
await p.waitForTimeout(2500);
assert.equal(await card(),cHang,'the sentence holds rather than drifting while the link stays silent');
assert.equal(await line(),cHang,'and both surfaces say the same thing');
});
