const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
const a=p.locator('#exTimestampStart839'),b=p.locator('#exTimestampEnd839'),h=p.locator('#exTimestampAdjacentIssue935'),prev=p.locator('#exTimestampPrevious934'),next=p.locator('#exTimestampNext934');
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.locator('#lpVideo').evaluate(v=>v.pause());await p.locator('#audioExcerpt549 summary').click();
const dur=await p.evaluate(()=>lpVideo.duration);assert.ok(dur>1);
const want=(x)=>p.evaluate(m=>T(m),x);
await a.fill('0:00');await b.fill('0:00.5');await a.dispatchEvent('input');
assert.equal(await prev.isDisabled(),true);assert.equal(await h.textContent(),await want('The previous segment would cross the file beginning.'));
await a.fill('bad');await a.dispatchEvent('input');assert.equal(await h.textContent(),await want('Enter two valid timestamp drafts to move them.'));
await a.fill('0:00.2');await b.fill('0:00.3');await a.dispatchEvent('input');assert.equal(await h.textContent(),'');assert.equal(await next.isDisabled(),false);assert.equal(await prev.isDisabled(),false);
const before=await p.evaluate(()=>JSON.stringify({s:exStart549.value,e:exEnd549.value,v:lpVideo.currentTime,p:lpVideo.paused}));
await p.setViewportSize({width:390,height:1000});
for(const lang of ['hi','gu']){await p.locator('#langBtn').click();await p.waitForFunction(l=>document.documentElement.lang===l&&langBtn.getAttribute('aria-busy')==='false',lang,{timeout:30000});await a.fill('0:00');await b.fill('0:00.5');await a.dispatchEvent('input');const t=await h.textContent();assert.equal(t,await want('The previous segment would cross the file beginning.'));assert.notEqual(t,'The previous segment would cross the file beginning.');assert.equal(await p.locator('html').evaluate(e=>e.scrollWidth<=innerWidth+1),true)}
assert.equal(await p.evaluate(()=>JSON.stringify({s:exStart549.value,e:exEnd549.value,v:lpVideo.currentTime,p:lpVideo.paused})),before);
assert.deepEqual(errors,[]);console.log('PASS adjacent draft unavailable reasons');});
