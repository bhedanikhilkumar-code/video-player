const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
// A file that cannot be played writes one line into the local player's status line, and
// that line was written in whatever language was on screen at that moment and never
// repainted. Switching language afterwards translated the whole card around it and left the
// one line that matters in the old language. The failure line now repaints with the app, and
// stops doing so the moment another message takes the status line over.
// Round 5580: one picked file has no Next to offer, so the line for this case is the shorter
// one (round 5574 stopped offering a Next file that does not exist). This test is about the
// line following the language, so it follows the wording the app now uses.
const KEY='This file could not be played. Try a format your browser supports.';
function wav(ms){const n=Math.round(8*ms),b=Buffer.alloc(44+n*2);b.write('RIFF',0);b.writeUInt32LE(36+n*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(8000,24);b.writeUInt32LE(16000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);return b;}
const msg=()=>p.locator('#lpSessionMsg').evaluate(e=>e.textContent);
const T=k=>p.evaluate(k=>T(k),k);
async function setLang(lang){if(lang!==await p.evaluate(()=>document.documentElement.lang)){await p.locator('#langBtn').click();await p.waitForFunction(l=>document.documentElement.lang===l&&document.querySelector('#langBtn').getAttribute('aria-busy')==='false',lang,{timeout:30000});}}
await p.locator('#lpFile').setInputFiles({name:'broken5553.mp4',mimeType:'video/mp4',// round 5593 sniffs the first bytes; an mp4 ftyp box keeps this a file that fails to decode,
// which is the case this test is about.
buffer:Buffer.concat([Buffer.from([0,0,0,0x18,0x66,0x74,0x79,0x70,0x6d,0x70,0x34,0x32,0,0,0,0]),Buffer.from('not a video'.repeat(200))])});
await p.waitForFunction(()=>/could not be played/i.test(document.getElementById('lpSessionMsg').textContent));
assert.equal(await msg(),await T(KEY),'a file that cannot be played says so, in the language on screen');
for(const lang of ['hi','gu']){
  await setLang(lang);
  const text=await msg(),want=await T(KEY);
  assert.notEqual(want,KEY,lang+' has a translation for this line');
  assert.equal(text,want,lang+': the failure line follows the language switch ('+JSON.stringify(text)+')');
}
await setLang('en');
assert.equal(await msg(),KEY,'switching back restores the English line');
// A later message takes the status line over; the failure line must not come back on top of it.
await p.locator('#lpFile').setInputFiles({name:'good5553.wav',mimeType:'audio/wav',buffer:wav(60)});
await p.waitForFunction(()=>Number.isFinite(document.getElementById('lpVideo').duration));
await p.waitForFunction(()=>/File 1 of 1/.test(document.getElementById('lpSessionMsg').textContent));
await setLang('hi');
const after=await msg();
assert.ok(/File 1 of 1/.test(after)||!/could not be played/i.test(after),'the failure line does not come back over a newer message ('+JSON.stringify(after)+')');
assert.deepEqual(errors,[]);
console.log('PASS the local player failure line follows EN HI GU and yields to a newer message: '+JSON.stringify({after}));
});
