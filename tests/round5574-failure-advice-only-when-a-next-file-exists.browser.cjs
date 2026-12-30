const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
// A picked file that cannot be played ended in "This file could not be played. Try a format
// your browser supports or choose Next file." That advice was offered even when the file was
// the only one picked - Next file is greyed out then, and on the last file of a batch too, so
// the app pointed at a control the user could not press. The Next clause now appears only
// when a next file really exists. Round 5574.
const WITH_NEXT='This file could not be played. Try a format your browser supports or choose Next file.';
const NO_NEXT='This file could not be played. Try a format your browser supports.';
// round 5593 sniffs the first bytes: an mp4 ftyp box keeps this media that will not decode,
// which is the case this test is about.
const junk=()=>new Uint8Array([0,0,0,0x18,0x66,0x74,0x79,0x70,0x6d,0x70,0x34,0x32,0,0,0,0,1,2,3,4,5,6,7,8,9,10,11,12]);
function wav(ms){const n=Math.round(8*ms),b=Buffer.alloc(44+n*2);b.write('RIFF',0);b.writeUInt32LE(36+n*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(8000,24);b.writeUInt32LE(16000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);return b;}
const msg=()=>p.locator('#lpSessionMsg').evaluate(e=>(e.textContent||'').trim());
const T=k=>p.evaluate(k=>T(k),k);
async function waitFor(re,ms){const started=Date.now();while(Date.now()-started<ms){const t=await msg();if(re.test(t))return t;await new Promise(r=>setTimeout(r,100));}return await msg();}
async function setLang(lang){for(let i=0;i<4;i++){const cur=await p.evaluate(()=>document.documentElement.lang);if(cur===lang)return;await p.locator('#langBtn').click();await p.waitForFunction(c=>document.documentElement.lang!==c&&document.querySelector('#langBtn').getAttribute('aria-busy')==='false',cur,{timeout:30000});}throw new Error('could not switch to '+lang);}

// 1. One file, and it cannot be played: Next is greyed out, so the line must not offer it.
await p.locator('#lpFile').setInputFiles({name:'broken5574.mp4',mimeType:'video/mp4',buffer:Buffer.from(junk())});
const one=await waitFor(/could not be played|stopped partway/i,8000);
assert.equal(await p.locator('#lpNext').evaluate(b=>b.disabled),true,'with one file picked, Next file is greyed out');
assert.equal(one,NO_NEXT,'the line does not offer a Next file that does not exist ('+JSON.stringify(one)+')');
assert.ok(!/Next file/.test(one),'the line does not mention Next file at all ('+JSON.stringify(one)+')');

// 2. The shorter line still follows the language, like the longer one did.
await setLang('hi');
const hi=await msg(), wantHi=await T(NO_NEXT);
assert.notEqual(wantHi,NO_NEXT,'hi has a translation for the shorter line');
assert.equal(hi,wantHi,'hi: the shorter line follows the language switch ('+JSON.stringify(hi)+')');
await setLang('en');
assert.equal(await msg(),NO_NEXT,'switching back restores the English shorter line');

// 3. Two files, first one bad: Next exists, so the advice is offered and the button works.
await p.locator('#lpFile').setInputFiles([
  {name:'broken5574.mp4',mimeType:'video/mp4',buffer:Buffer.from(junk())},
  {name:'good5574.wav',mimeType:'audio/wav',buffer:Buffer.from(wav(60))}
]);
const two=await waitFor(/could not be played|File 1 of 2/i,8000);
assert.equal(await p.locator('#lpNext').evaluate(b=>b.disabled),false,'with two files picked, Next file is pressable');
assert.equal(two,WITH_NEXT,'the line still offers Next file when there is one ('+JSON.stringify(two)+')');
await p.locator('#lpNext').click();
const moved=await waitFor(/File 2 of 2/,6000);
assert.ok(/File 2 of 2/.test(moved),'Next file really moves to the second file ('+JSON.stringify(moved)+')');
assert.ok(!/could not be played/i.test(moved),'the failure line does not follow the user onto the good file ('+JSON.stringify(moved)+')');
assert.deepEqual(errors,[]);
console.log('PASS the Next-file advice appears only when a next file exists: '+JSON.stringify({one,two,moved}));
});
