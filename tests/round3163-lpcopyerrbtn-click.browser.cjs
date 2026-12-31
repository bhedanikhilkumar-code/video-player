const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
await p.evaluate(()=>{window.__cp=[];lpVideo.pause();lpVideo.currentTime=0.3;Object.defineProperty(navigator,'clipboard',{value:{writeText:t=>{window.__cp.push(t);return Promise.resolve()}},configurable:true})});
// Round 7619 changed the contract this test was written against: with no error the chip used to copy the
// word "None", which reads like an error code to whoever receives it. It now copies nothing and says why.
await p.locator('#lpCopyErrBtn').click();await p.waitForTimeout(250);const r=await p.evaluate(()=>window.__cp);assert.deepEqual(r,[]);
const said=await p.evaluate(()=>{const t=document.querySelector('#vpToast');return t?(t.textContent||'').trim():'';});
assert.match(said,/no error to copy/i,'the chip says why it copied nothing: "'+said+'"');
assert.deepEqual(errors,[]);console.log('PASS the Copy error state button copies nothing when there is no error, and says so');});
