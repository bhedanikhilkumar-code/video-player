const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
// Dropping a mix of playable files and files that are not media opened the playable ones and
// dropped the rest without a word, so the user believed everything they dropped had been
// opened. The app now says how many it left out, and keeps the single-file refusal it had.
// Round 5578.
function wav(ms){const n=Math.round(8*ms),b=Buffer.alloc(44+n*2);b.write('RIFF',0);b.writeUInt32LE(36+n*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(8000,24);b.writeUInt32LE(16000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);return b;}
const WAV=wav(60).toString('base64');
async function drop(list){return p.evaluate(async(list)=>{
  const dt=new DataTransfer();
  list.forEach(x=>{const u=x.b64?Uint8Array.from(atob(x.b64),c=>c.charCodeAt(0)):new Uint8Array(x.bytes||[]);dt.items.add(new File([u],x.name,{type:x.type}));});
  const t=document.getElementById('vpToast'); if(t) t.textContent='';
  window.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt}));
  await new Promise(r=>setTimeout(r,900));
  const toast=document.getElementById('vpToast');
  return {toast:toast?(toast.textContent||'').trim():'', line:(document.getElementById('lpSessionMsg').textContent||'').trim(), duration:document.getElementById('lpVideo').duration};
},list);}

// 1. One playable file and one that is not media: the playable one opens, the skip is reported.
const mixed=await drop([{name:'song5578.wav',type:'audio/wav',b64:WAV},{name:'notes5578.txt',type:'text/plain',bytes:[104,105]}]);
assert.ok(Number.isFinite(mixed.duration),'the playable file in the drop still opens ('+JSON.stringify(mixed)+')');
assert.ok(/1/.test(mixed.toast)&&/Skipped/i.test(mixed.toast),'the app says how many files it left out ('+JSON.stringify(mixed.toast)+')');
assert.ok(!/cannot be played here\.?$/.test(mixed.toast),'it does not claim the whole drop failed ('+JSON.stringify(mixed.toast)+')');

// 2. Two files left out are counted, not guessed.
const two=await drop([{name:'song2-5578.wav',type:'audio/wav',b64:WAV},{name:'a5578.txt',type:'text/plain',bytes:[1]},{name:'b5578.pdf',type:'application/pdf',bytes:[1]}]);
assert.ok(/2/.test(two.toast),'both skipped files are counted ('+JSON.stringify(two.toast)+')');

// 3. A drop with nothing playable keeps the plain refusal.
const none=await drop([{name:'c5578.txt',type:'text/plain',bytes:[1]}]);
// the toast now carries a dismiss glyph; compare the sentence, not the button
assert.equal(none.toast.replace(/[\u2715\u00d7]/g,'').replace(/\s+/g,' ').trim(),'That file cannot be played here.','a drop with nothing playable still says the file cannot be played ('+JSON.stringify(none.toast)+')');

// 4. A drop with nothing to skip says nothing extra.
const clean=await drop([{name:'song3-5578.wav',type:'audio/wav',b64:WAV}]);
assert.ok(!/Skipped/i.test(clean.toast),'a clean drop says nothing about skipped files ('+JSON.stringify(clean.toast)+')');
assert.deepEqual(errors,[]);
console.log('PASS a drop reports the files it left out: '+JSON.stringify({mixed:mixed.toast,two:two.toast}));
});
