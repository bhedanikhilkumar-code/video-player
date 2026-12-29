const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
// The local player's "File 1 of 2: name" line was built once, by joining translated pieces in
// the language of that moment. A language switch translated the card around it and left the
// one line that says which file you are looking at in the old language. It is now rebuilt
// from its parts on a language change.
function wav(ms){const n=Math.round(8*ms),b=Buffer.alloc(44+n*2);b.write('RIFF',0);b.writeUInt32LE(36+n*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(8000,24);b.writeUInt32LE(16000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);return b;}
const msg=()=>p.locator('#lpSessionMsg').evaluate(e=>e.textContent);
const want=()=>p.evaluate(()=>({head:T("File ")+1+T(" of ")+2+": one5555.wav",a:T(". Media controls available where your browser allows them."),b:T(". This browser does not support Media Session controls.")}));
const same=(text,w)=>text.startsWith(w.head)&&(text.endsWith(w.a)||text.endsWith(w.b));
async function setLang(lang){if(lang!==await p.evaluate(()=>document.documentElement.lang)){await p.locator('#langBtn').click();await p.waitForFunction(l=>document.documentElement.lang===l&&document.querySelector('#langBtn').getAttribute('aria-busy')==='false',lang,{timeout:30000});}}
await p.locator('#lpFile').setInputFiles([{name:'one5555.wav',mimeType:'audio/wav',buffer:wav(60)},{name:'two5555.wav',mimeType:'audio/wav',buffer:wav(60)}]);
await p.waitForFunction(()=>/File 1 of 2/.test(document.getElementById('lpSessionMsg').textContent));
const en=await msg(),enWant=await want();
assert.ok(same(en,enWant),'the line names the file it is on ('+JSON.stringify(en)+')');
for(const lang of ['hi','gu']){
  await setLang(lang);
  const text=await msg(),w=await want();
  assert.notEqual(w.head,enWant.head,lang+' translates the line from the same parts');
  assert.ok(same(text,w),lang+': the file line follows the language switch ('+JSON.stringify(text)+')');
}
await setLang('en');
assert.equal(await msg(),en,'switching back rebuilds the English line');
// A failure on the same file takes the line over and must not be replaced by a stale rebuild.
await p.locator('#lpFile').setInputFiles({name:'broken5555.mp4',mimeType:'video/mp4',buffer:Buffer.from('not a video'.repeat(200))});
await p.waitForFunction(()=>/This file is not a video or audio file/.test(document.getElementById('lpSessionMsg').textContent));
await setLang('hi');
const after=await msg();
assert.ok(!/File 1 of 1/.test(after),'the file line does not rebuild over a failure message ('+JSON.stringify(after)+')');
assert.deepEqual(errors,[]);
console.log('PASS the local player file line follows EN HI GU and yields to a failure message: '+JSON.stringify({after}));
});
