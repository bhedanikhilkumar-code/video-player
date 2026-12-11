// Round 5956 fix (w2): the line the chip left behind said "Subtitles turned off.", which reads like a
// toggle while the chip actually threw the picked file away - the way back went unsaid.
// Round 5988 fix (w2): round 5957 then made the chip a real toggle (the file stays loaded, the captions
// hide, the same chip brings them back) and 5958 gave discarding its own chip, so this test still
// expected the track to disappear and had been failing on main ever since. Its point is unchanged -
// the reader is told how to get the captions back - so it now checks the way back that exists: the
// chip itself, reading "Subtitles on", with the status line saying they are off and nothing telling
// anyone to pick the file again.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
await p.waitForFunction(()=>lpVideo.readyState>=2,null,{timeout:15000});
await p.locator('#lpSubFile').setInputFiles(require('path').join(__dirname,'f6-sync.vtt'));
await p.waitForTimeout(800);
await p.click('#langBtn');
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:20000});
await p.waitForTimeout(900);
assert.equal(await p.locator('#lpVideo track').count(),1,'the subtitle track should be loaded first');
await p.evaluate(()=>document.getElementById('lpSubOff').click());
await p.waitForTimeout(400);
const st=await p.evaluate(()=>{const t=document.querySelector('#lpVideo track');const b=document.getElementById('lpSubOff');return {tracks:document.querySelectorAll('#lpVideo track').length,mode:t?t.track.mode:null,chip:b.textContent.trim(),hidden:b.hidden,msg:document.getElementById('lpSubMsg').textContent.trim()};});
assert.equal(st.tracks,1,'hiding the captions keeps the picked file, got: '+JSON.stringify(st));
assert.equal(st.mode,'hidden','the captions are hidden, not thrown away');
assert.equal(st.hidden,false,'the chip stays so there is a way back');
assert.equal(st.chip,'सबटाइटल चालू','the chip offers the way back in Hindi, got: '+st.chip);
assert.match(st.msg,/सबटाइटल बंद/,'the line says the captions are off, got: '+st.msg);
assert.doesNotMatch(st.msg,/फ़ाइल फिर चुनें/,'nothing tells the reader to pick the file again, got: '+st.msg);
await p.click('#langBtn');await p.click('#langBtn');
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:20000});
await p.waitForTimeout(900);
const back=await p.evaluate(()=>({chip:document.getElementById('lpSubOff').textContent.trim(),msg:document.getElementById('lpSubMsg').textContent.trim()}));
assert.equal(back.chip,'Subtitles on','the way back is on screen in English, got: '+back.chip);
assert.equal(back.msg,'Subtitles turned off.','the line follows a language switch back to English, got: '+back.msg);
assert.deepEqual(errors,[]);console.log('PASS the off line leaves the way back on screen');});
