// Round 6014 (w2): a subtitle timing that comes back by itself needs to say so - a reader who
// Fix (round 8201): this pin could not pass. The timing store is keyed by name|size|lastModified, and
// the fixture it picked regenerated its timestamp on every boot, so after the reload the key never
// matched and the restore it tests never happened - it was red on main for as long as it existed and
// proved nothing. The seed must survive the reload it tests: the File is now built in the page with a
// pinned lastModified. Mutation check: drop the save of the offset and this pin goes red at "the shift
// came back", which it could not do before.
// loaded the file yesterday has no way to know why the row is not at zero. The restored line says
// it was remembered, and the next click on a chip goes back to the plain line.
const assert=require('node:assert/strict');const path=require('node:path');
require('./round538-harness.cjs')(async({p,boot,errors})=>{
const sub=''+path.join(__dirname,'f6-sync.vtt')+'';
// The timing store is keyed by name|size|lastModified, so the same file has to come back with the
// same timestamp across the reload - a fixture regenerated on each boot can never test the restore
// it is here to test. The File is built in the page with a pinned lastModified instead.
const fx=require('./round799-sqrt-fixture.cjs')();const LM=1797000000000;
const pickVideo=async()=>{await p.evaluate(async({name,mimeType,b64,lm})=>{const bin=atob(b64);const arr=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)arr[i]=bin.charCodeAt(i);const f=new File([arr],name,{type:mimeType,lastModified:lm});const dt=new DataTransfer();dt.items.add(f);const input=document.getElementById('lpFile');input.files=dt.files;input.dispatchEvent(new Event('change',{bubbles:true}));},{name:fx.name,mimeType:fx.mimeType,b64:fx.buffer.toString('base64'),lm:LM});};
const load=async()=>{await pickVideo();await p.waitForFunction(()=>window.lpVideo&&lpVideo.readyState>=2);await p.locator('#lpSubFile').setInputFiles(sub);await p.waitForTimeout(1000);};
const msg=()=>p.evaluate(()=>document.getElementById('lpSubSyncMsg').textContent.trim());
await load();
await p.evaluate(()=>document.getElementById('lpSubPlus5').click());await p.waitForTimeout(400);
assert.ok(!/Remembered/.test(await msg()),'a fresh shift is not announced as remembered, got: '+await msg());
await boot(); await load();
assert.equal(await p.evaluate(()=>document.getElementById('lpSubSyncVal').textContent.trim()),'+5.0 s','the shift came back');
assert.match(await msg(),/Remembered for this video/, 'and the line says it was remembered, got: '+await msg());
await p.evaluate(()=>document.getElementById('lpSubPlus5').click());await p.waitForTimeout(400);
assert.ok(!/Remembered/.test(await msg()),'the next click is a plain shift again, got: '+await msg());
await p.click('#langBtn');
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:8000});
await p.waitForTimeout(1000);
await boot(); await load();
assert.match(await msg(),/इस वीडियो के लिए याद रखा गया/,'and it reads in Hindi after a switch, got: '+await msg());
assert.deepEqual(errors,[]);console.log('PASS the restored timing says it was remembered');});
