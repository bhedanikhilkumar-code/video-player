const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
const a=p.locator('#exTimestampStart839'),b=p.locator('#exTimestampEnd839'),e=p.locator('#exTimestampHalfPrevious937'),l=p.locator('#exTimestampHalfNext937'),undo=p.locator('#exTimestampUndo855');
assert.equal(await e.isDisabled(),true);
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.locator('#lpVideo').evaluate(v=>v.pause());await p.locator('#audioExcerpt549 summary').click();
const snap=()=>p.evaluate(()=>JSON.stringify({s:exStart549.value,e:exEnd549.value,v:lpVideo.currentTime,w:exDownload549.hasAttribute('href')}));
const saved=await snap();
await a.fill('0:00.2');await b.fill('0:00.4');await a.dispatchEvent('input');
await l.click();assert.equal(await a.inputValue(),'0:00.3');assert.equal(await b.inputValue(),'0:00.5');await undo.click();assert.equal(await a.inputValue(),'0:00.2');assert.equal(await b.inputValue(),'0:00.4');
await e.click();assert.equal(await a.inputValue(),'0:00.1');assert.equal(await b.inputValue(),'0:00.3');
await a.fill('0:00');await b.fill('0:00.2');await a.dispatchEvent('input');assert.equal(await e.isDisabled(),true);await e.evaluate(x=>x.dispatchEvent(new MouseEvent('click',{bubbles:true})));assert.equal(await a.inputValue(),'0:00');assert.equal(await b.inputValue(),'0:00.2');
assert.equal(await snap(),saved);
await p.setViewportSize({width:390,height:1000});
for(const lang of ['hi','gu']){await p.locator('#langBtn').click();await p.waitForFunction(x=>document.documentElement.lang===x&&langBtn.getAttribute('aria-busy')==='false',lang,{timeout:30000});assert.equal(await l.textContent(),await p.evaluate(()=>T('Half-step draft later')));assert.notEqual(await l.textContent(),'Half-step draft later');assert.equal(await p.locator('html').evaluate(x=>x.scrollWidth<=innerWidth+1),true)}
assert.deepEqual(errors,[]);console.log('PASS half-step drafts exact undo guards nonmutation EN HI GU');});
