// Round 5962 fix (w2): "Remove subtitle file" hides itself once it has done its job, which used to
// drop focus onto <body>. A keyboard user who pressed Enter on it lost their place in the Subtitles
// row and the next Tab restarted from the top of the page. Focus now moves to the "Load .srt / .vtt"
// chip that takes its place.
const assert=require('node:assert/strict'),path=require('node:path');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
await p.waitForFunction(()=>window.lpVideo&&lpVideo.readyState>=2);
await p.locator('#lpSubFile').setInputFiles(''+path.join(__dirname,'f6-sync.vtt')+'');
await p.waitForFunction(()=>!document.getElementById('lpSubRm5958').hidden,null,{timeout:15000});
await p.focus('#lpSubRm5958');
assert.equal(await p.evaluate(()=>document.activeElement.id),'lpSubRm5958','the Remove chip takes focus');
await p.keyboard.press('Enter');
await p.waitForFunction(()=>document.getElementById('lpSubRm5958').hidden,null,{timeout:8000});
const after=await p.evaluate(()=>({id:document.activeElement.id,tag:document.activeElement.tagName,loadHidden:document.getElementById('lpSubBtn').hidden,msg:document.getElementById('lpSubMsg').textContent.trim()}));
assert.notEqual(after.tag,'BODY','focus must not fall back to the page body, got '+JSON.stringify(after));
assert.equal(after.id,'lpSubBtn','focus lands on the Load subtitle chip, got '+JSON.stringify(after));
assert.equal(after.loadHidden,false,'the chip focus landed on is visible');
assert.match(after.msg,/Subtitles removed/,'the removal is still announced');
assert.deepEqual(errors,[]);console.log('PASS removing the subtitle file keeps keyboard focus in the Subtitles row');});
