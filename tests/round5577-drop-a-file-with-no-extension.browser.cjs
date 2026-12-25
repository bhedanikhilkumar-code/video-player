const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
// Dropping a file was refused with "That file cannot be played here." unless its name ended in
// one of a short list of extensions or the browser had already labelled it as media. A recording
// saved without an extension, or one handed over with no type, was turned away even though it
// plays fine - a claim about a file the app never opened. Now only a file that clearly is not
// media is refused; anything else goes to the player, which says what really happened if it
// cannot be decoded. Round 5577.
function wav(ms){const n=Math.round(8*ms),b=Buffer.alloc(44+n*2);b.write('RIFF',0);b.writeUInt32LE(36+n*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(8000,24);b.writeUInt32LE(16000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);return b;}
async function drop(files){return p.evaluate(async(list)=>{
  const dt=new DataTransfer();
  list.forEach(x=>{const u=x.b64?Uint8Array.from(atob(x.b64),c=>c.charCodeAt(0)):new Uint8Array(x.bytes||[]);dt.items.add(new File([u],x.name,{type:x.type}));});
  window.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt}));
  await new Promise(r=>setTimeout(r,900));
  const v=document.getElementById('lpVideo'), t=document.getElementById('vpToast');
  return {line:(document.getElementById('lpSessionMsg').textContent||'').trim(), duration:v.duration, toast:t?(t.textContent||'').trim():'', src:(v.getAttribute('src')||'').slice(0,5)};
},files);}
const msg=()=>p.locator('#lpSessionMsg').evaluate(e=>(e.textContent||'').trim());

// 1. A recording with no extension and no type plays; it is not refused.
const bare=await drop([{name:'recording5577',type:'',b64:wav(60).toString('base64')}]);
assert.ok(Number.isFinite(bare.duration),'a dropped recording with no extension loads ('+JSON.stringify(bare)+')');
assert.ok(!/cannot be played here/.test(bare.toast),'the app does not claim it cannot be played ('+JSON.stringify(bare.toast)+')');
assert.ok(/recording5577/.test(bare.line),'the dropped file becomes the open file ('+JSON.stringify(bare.line)+')');

// 2. A file that clearly is not media is still refused, and the open file is left alone.
const text=await drop([{name:'notes5577.txt',type:'text/plain',bytes:[104,105]}]);
assert.ok(/cannot be played here/.test(text.toast),'a dropped text file is still refused ('+JSON.stringify(text.toast)+')');
assert.ok(/recording5577/.test(await msg()),'a refused drop does not replace the open file ('+JSON.stringify(await msg())+')');

// 3. A dropped file that carries a proper media type still plays.
const typed=await drop([{name:'typed5577.wav',type:'audio/wav',b64:wav(60).toString('base64')}]);
assert.ok(Number.isFinite(typed.duration),'a dropped wav with a media type still loads ('+JSON.stringify(typed)+')');
assert.ok(/typed5577/.test(typed.line),'the typed file becomes the open file ('+JSON.stringify(typed.line)+')');
assert.deepEqual(errors,[]);
console.log('PASS a dropped file is judged by what it is, not by its extension: '+JSON.stringify({bare:bare.line,text:text.toast,typed:typed.line}));
});
