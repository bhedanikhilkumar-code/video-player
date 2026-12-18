const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
const a=p.locator('#exTimestampStart839'),b=p.locator('#exTimestampEnd839'),w=p.locator('#exTimestampWholeSeconds938'),undo=p.locator('#exTimestampUndo855');
assert.equal(await w.isDisabled(),true);
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.locator('#lpVideo').evaluate(v=>v.pause());await p.locator('#audioExcerpt549 summary').click();
assert.ok(await p.evaluate(()=>lpVideo.duration)>=1);
const snap=()=>p.evaluate(()=>JSON.stringify({s:exStart549.value,e:exEnd549.value,v:lpVideo.currentTime,w:exDownload549.hasAttribute('href')}));
const saved=await snap(),fill=async(x,y)=>{await a.fill(x);await b.fill(y);await a.dispatchEvent('input')};
await fill('0:00.2','0:00.4');assert.equal(await w.isDisabled(),false);await w.click();assert.equal(await a.inputValue(),'0:00');assert.equal(await b.inputValue(),'0:01');assert.equal(await w.isDisabled(),true);
await undo.click();assert.equal(await a.inputValue(),'0:00.2');assert.equal(await b.inputValue(),'0:00.4');
await fill('0:00','0:01');assert.equal(await w.isDisabled(),true);await w.evaluate(x=>x.dispatchEvent(new MouseEvent('click',{bubbles:true})));assert.equal(await a.inputValue(),'0:00');assert.equal(await b.inputValue(),'0:01');
await fill('bad','0:01');assert.equal(await w.isDisabled(),true);
assert.equal(await snap(),saved);
await p.setViewportSize({width:390,height:1000});
for(const lang of ['hi','gu']){await p.locator('#langBtn').click();await p.waitForFunction(x=>document.documentElement.lang===x&&langBtn.getAttribute('aria-busy')==='false',lang,{timeout:30000});assert.equal(await w.textContent(),await p.evaluate(()=>T('Snap drafts outward to whole seconds')));assert.notEqual(await w.textContent(),'Snap drafts outward to whole seconds');assert.equal(await p.locator('html').evaluate(x=>x.scrollWidth<=innerWidth+1),true)}
assert.deepEqual(errors,[]);console.log('PASS whole-second draft snap exact undo guards nonmutation EN HI GU');});
