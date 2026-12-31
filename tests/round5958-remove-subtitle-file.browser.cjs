// Round 5958 new (w2): with "Subtitles off" turned into a toggle, nothing on the page could throw the
// loaded subtitle file away any more. A "Remove subtitle file" chip sits beside it while a file is
// loaded, and the line it leaves says how to bring the subtitles back.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
await p.waitForFunction(()=>lpVideo.readyState>=2,null,{timeout:15000});
const rm=()=>p.evaluate(()=>{const b=document.getElementById('lpSubRm5958');return b?{hidden:b.hidden,text:(b.textContent||'').trim()}:null;});
assert.notEqual(await rm(),null,'the Remove subtitle file chip should exist');
assert.equal((await rm()).hidden,true,'it stays hidden until a subtitle file is loaded');
await p.locator('#lpSubFile').setInputFiles(require('path').join(__dirname,'f6-sync.vtt'));
await p.waitForTimeout(800);
assert.equal(await p.locator('#lpVideo track').count(),1);
assert.equal((await rm()).hidden,false,'it shows once a file is loaded');
assert.equal((await rm()).text,'Remove subtitle file');
await p.click('#langBtn');
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:20000});
await p.waitForTimeout(900);
assert.equal((await rm()).text,'सबटाइटल फ़ाइल हटाएं','the chip is translated');
await p.evaluate(()=>document.getElementById('lpSubRm5958').click());
await p.waitForTimeout(400);
assert.equal(await p.locator('#lpVideo track').count(),0,'Remove discards the loaded file');
assert.equal((await rm()).hidden,true,'and the chip goes away with it');
assert.equal(await p.evaluate(()=>document.getElementById('lpSubOff').hidden),true,'the toggle goes too');
const msg=(await p.locator('#lpSubMsg').textContent()).trim();
assert.match(msg,/फ़ाइल फिर चुनें/,'the line says how to bring them back, got: '+msg);
assert.deepEqual(errors,[]);console.log('PASS Remove subtitle file discards on purpose and says so');});
