const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
const a=p.locator('#exTimestampStart839'),b=p.locator('#exTimestampEnd839'),pr=p.locator('#exTimestampPreviousRange936'),nx=p.locator('#exTimestampNextRange936'),undo=p.locator('#exTimestampUndo855');
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.locator('#lpVideo').evaluate(v=>v.pause());await p.locator('#audioExcerpt549 summary').click();
const T=(m)=>p.evaluate(x=>T(x),m),fill=async(x,y)=>{await a.fill(x);await b.fill(y);await a.dispatchEvent('input')};
const snap=()=>p.evaluate(()=>JSON.stringify({s:exStart549.value,e:exEnd549.value,v:lpVideo.currentTime,u:exTimestampUndo855.disabled,a:exTimestampStart839.value,b:exTimestampEnd839.value}));
await fill('0:00.2','0:00.3');const saved=await snap();
assert.equal(await pr.textContent(),(await T('Previous segment preview: {a} to {b}. Not staged.')).replace('{a}','0:00.1').replace('{b}','0:00.2'));
assert.equal(await nx.textContent(),(await T('Next segment preview: {a} to {b}. Not staged.')).replace('{a}','0:00.3').replace('{b}','0:00.4'));
assert.equal(await snap(),saved);
await fill('0:00','0:00.1');assert.equal(await pr.textContent(),await T('Previous segment is unavailable for these drafts.'));assert.ok((await nx.textContent()).includes('0:00.1'));
await fill('bad','0:01');assert.equal(await pr.textContent(),await T('Previous segment is unavailable for these drafts.'));assert.equal(await nx.textContent(),await T('Next segment is unavailable for these drafts.'));
await p.setViewportSize({width:390,height:1000});
for(const lang of ['hi','gu']){await p.locator('#langBtn').click();await p.waitForFunction(l=>document.documentElement.lang===l&&langBtn.getAttribute('aria-busy')==='false',lang,{timeout:30000});await fill('0:00.2','0:00.3');const t=await pr.textContent();assert.ok(t.includes('0:00.1')&&t.includes('0:00.2'));assert.equal(t.includes('Previous segment'),false);assert.equal(await p.locator('html').evaluate(e=>e.scrollWidth<=innerWidth+1),true)}
assert.deepEqual(errors,[]);console.log('PASS adjacent segment previews read only');});
