const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
// When a picked file cannot be played, the player looks inside it and names the real cause -
// HEVC video, or an MKV/AVI container. That line was written once, in the language on screen
// when the file failed, and never repainted: switching to Hindi translated the card around it
// and left the explanation in English, so the one line that says why the file will not play
// was the one line in the wrong language. Round 5573.
const HEVC='This video uses HEVC (H.265), which this browser cannot play. Open it in Safari or Edge, or convert it to an H.264 MP4.';
function mp4Hevc(){
  const ftyp=Buffer.alloc(24);
  ftyp.writeUInt32BE(24,0); ftyp.write('ftyp',4); ftyp.write('isom',8); ftyp.writeUInt32BE(512,12); ftyp.write('isom',16); ftyp.write('mp41',20);
  const payload=Buffer.alloc(400); payload.write('hvc1',40);
  const moov=Buffer.alloc(8+payload.length);
  moov.writeUInt32BE(8+payload.length,0); moov.write('moov',4); payload.copy(moov,8);
  return Buffer.concat([ftyp,moov]);
}
function mkv(){
  const b=Buffer.alloc(300); b[0]=0x1a; b[1]=0x45; b[2]=0xdf; b[3]=0xa3; b.write('V_MPEG4/ISO/AVC',60); return b;
}
function wav(ms){const n=Math.round(8*ms),b=Buffer.alloc(44+n*2);b.write('RIFF',0);b.writeUInt32LE(36+n*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(8000,24);b.writeUInt32LE(16000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);return b;}
const msg=()=>p.locator('#lpSessionMsg').evaluate(e=>e.textContent);
const T=k=>p.evaluate(k=>T(k),k);
async function setLang(lang){for(let i=0;i<4;i++){const cur=await p.evaluate(()=>document.documentElement.lang);if(cur===lang)return;await p.locator('#langBtn').click();await p.waitForFunction(c=>document.documentElement.lang!==c&&document.querySelector('#langBtn').getAttribute('aria-busy')==='false',cur,{timeout:30000});}throw new Error('could not switch to '+lang);}
async function waitFor(re,ms){const started=Date.now();while(Date.now()-started<ms){const t=(await msg()).trim();if(re.test(t))return t;await new Promise(r=>setTimeout(r,100));}return (await msg()).trim();}

// 1. HEVC: the diagnosis follows the language, both ways.
await p.locator('#lpFile').setInputFiles({name:'hevc5573.mp4',mimeType:'video/mp4',buffer:mp4Hevc()});
const first=await waitFor(/HEVC/,8000);
assert.equal(first,HEVC,'an HEVC file names the codec, in the language on screen ('+JSON.stringify(first)+')');
for(const lang of ['hi','gu']){
  await setLang(lang);
  const text=(await msg()).trim(),want=await T(HEVC);
  assert.notEqual(want,HEVC,lang+' has a translation for the HEVC line');
  assert.equal(text,want,lang+': the HEVC line follows the language switch ('+JSON.stringify(text)+')');
}
await setLang('en');
assert.equal((await msg()).trim(),HEVC,'switching back restores the English HEVC line');

// 2. A container the browser cannot open gets the same treatment.
await p.locator('#lpFile').setInputFiles({name:'movie5573.mkv',mimeType:'video/x-matroska',buffer:mkv()});
const kind=await waitFor(/MKV/,8000);
assert.ok(/^This MKV file uses a format/.test(kind),'an MKV file names the container ('+JSON.stringify(kind)+')');
await setLang('hi');
const KIND='This {kind} file uses a format this browser cannot play. Convert it to an H.264 MP4 with AAC audio.';
const kindHi=(await msg()).trim(),wantKind=(await T(KIND)).replace('{kind}','MKV');
assert.equal(kindHi,wantKind,'hi: the MKV line follows the language switch ('+JSON.stringify(kindHi)+')');
assert.ok(!/^This MKV file/.test(kindHi),'hi: the MKV line is no longer English ('+JSON.stringify(kindHi)+')');
await setLang('en');

// 3. A newer message owns the line: the old diagnosis must not repaint over it.
await p.locator('#lpFile').setInputFiles({name:'good5573.wav',mimeType:'audio/wav',buffer:wav(60)});
await p.waitForFunction(()=>/File 1 of 1/.test(document.getElementById('lpSessionMsg').textContent));
await setLang('gu');
const after=(await msg()).trim();
assert.ok(!/HEVC|MKV/.test(after),'the old diagnosis does not come back over a newer message ('+JSON.stringify(after)+')');
assert.ok(/good5573\.wav/.test(after),'the newer message stays on the line ('+JSON.stringify(after)+')');
assert.deepEqual(errors,[]);
console.log('PASS the unplayable-file diagnosis follows EN HI GU and yields to a newer message: '+JSON.stringify({kindHi,after}));
});
