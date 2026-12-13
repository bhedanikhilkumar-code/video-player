// Round 5957 fix (w2): "Subtitles off" used to throw the picked subtitle file away - the track was
// removed, the chip vanished and the only way back was finding the same file again. It is a real
// toggle now: the track stays loaded and its mode goes hidden and back.
//
// Round 9429 rewrote this pin: the chip used to say what the next tap would do ("Subtitles off" while
// the captions were on) and carried no aria-pressed, because round 5964 was right that a screen reader
// should not hear "Subtitles off, pressed". The words were the problem, not the state: a person watching
// captions read "Subtitles off" as a fact about the app, and the own-subtitle chip and the CC chip both
// name the state. The chip names the state now and carries aria-pressed with it, so this pin expects the
// opposite of what it expected this morning, on purpose.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.evaluate(()=>{document.getElementById('controls').hidden=false;if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();});
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
await p.waitForFunction(()=>lpVideo.readyState>=2,null,{timeout:15000});
await p.locator('#lpSubFile').setInputFiles(require('path').join(__dirname,'f6-sync.vtt'));
await p.waitForTimeout(800);
const st=()=>p.evaluate(()=>({tracks:document.querySelectorAll('#lpVideo track').length,mode:(document.querySelector('#lpVideo track')||{}).track?document.querySelector('#lpVideo track').track.mode:null,chip:(document.getElementById('lpSubOff').textContent||'').trim(),pressed:document.getElementById('lpSubOff').getAttribute('aria-pressed'),hidden:document.getElementById('lpSubOff').hidden,msg:(document.getElementById('lpSubMsg').textContent||'').trim()}));
let s=await st();
assert.equal(s.tracks,1,'the subtitle file should be loaded'); assert.equal(s.mode,'showing'); assert.equal(s.chip,'Subtitles: on'); assert.equal(s.pressed,'true','the chip names the state and says it to a screen reader'); assert.equal(s.hidden,false);
await p.evaluate(()=>document.getElementById('lpSubOff').click()); await p.waitForTimeout(300);
s=await st();
assert.equal(s.tracks,1,'the loaded file must stay after Subtitles off');
assert.equal(s.mode,'hidden','the track is hidden, not removed');
assert.equal(s.chip,'Subtitles: off','the chip names the state it is now in');
assert.equal(s.pressed,'false','and says the off state to a screen reader');
assert.match(s.msg,/Subtitles turned off\./,'the status line says they are off, got: '+s.msg);
// a timing nudge while they are off must not bring them back
await p.click('#lpSubPlus05'); await p.waitForTimeout(400);
s=await st();
assert.equal(s.mode,'hidden','the sync rebuild keeps the captions hidden, got: '+s.mode);
assert.equal(s.tracks,1);
await p.evaluate(()=>document.getElementById('lpSubOff').click()); await p.waitForTimeout(300);
s=await st();
assert.equal(s.mode,'showing','the second tap shows the same file again');
assert.equal(s.chip,'Subtitles: on'); assert.equal(s.pressed,'true');
assert.match(s.msg,/Subtitles turned on\./,'the status line says they are back, got: '+s.msg);
// the chip's words follow the language, and the C key goes through the same chip
await p.click('#langBtn');
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:20000});
await p.waitForTimeout(900);
assert.equal((await st()).chip,'सबटाइटल: चालू','the chip is translated after a language switch');
await p.evaluate(()=>{if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();});
await p.keyboard.press('c'); await p.waitForTimeout(400);
s=await st();
assert.equal(s.mode,'hidden','C hides the loaded subtitles'); assert.equal(s.chip,'सबटाइटल: बंद','and the chip flips with it, got: '+s.chip);
assert.deepEqual(errors,[]);console.log('PASS Subtitles off is a toggle that keeps the loaded file');});
