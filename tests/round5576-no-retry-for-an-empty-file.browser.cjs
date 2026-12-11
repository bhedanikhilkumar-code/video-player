const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
// The recovery card offers "Retry this source" to reload the open file at its last good
// position. For a file with nothing in it that button cannot work: reloading reads the same
// empty file and ends in the same message telling the user to choose another file. The card
// now leaves Retry out for an empty file, and keeps it for a file that has bytes. Round 5576.
const retryDisabled=()=>p.locator('#recoveryRetry346').evaluate(b=>b.disabled);
function wav(ms){const n=Math.round(8*ms),b=Buffer.alloc(44+n*2);b.write('RIFF',0);b.writeUInt32LE(36+n*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(8000,24);b.writeUInt32LE(16000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);return b;}

// 1. Empty file: Retry cannot help, so it is not offered.
await p.locator('#lpFile').setInputFiles({name:'empty5576.mp4',mimeType:'video/mp4',buffer:Buffer.alloc(0)});
await p.waitForFunction(()=>/0 bytes/.test(document.getElementById('lpSessionMsg').textContent));
assert.equal(await retryDisabled(),true,'an empty file gets no Retry button');
assert.equal(await p.locator('#recoveryMsg346').evaluate(e=>(e.textContent||'').trim()),
  'This file is empty (0 bytes). Choose another file.','the card still tells the user what to do instead');

// 2. A file with bytes but no playable media: a reload can still succeed (a half-written copy
//    can finish on disk), so Retry stays offered.
await p.locator('#lpFile').setInputFiles({name:'junk5576.mp4',mimeType:'video/mp4',buffer:Buffer.from(new Uint8Array([1,2,3,4,5,6,7,8]))});
// round 5593: a file whose bytes are not media now says so instead of the generic line.
await p.waitForFunction(()=>/not a video or audio file/i.test(document.getElementById('lpSessionMsg').textContent));
assert.equal(await retryDisabled(),false,'a file with bytes still offers Retry');

// 3. A good file offers Retry, and pressing it still starts a retry the user can cancel.
await p.locator('#lpFile').setInputFiles({name:'good5576.wav',mimeType:'audio/wav',buffer:Buffer.from(wav(60))});
await p.waitForFunction(()=>Number.isFinite(document.getElementById('lpVideo').duration));
assert.equal(await retryDisabled(),false,'a playable file offers Retry');
await p.locator('#localRecovery346').evaluate(d=>{d.open=true;});
await p.locator('#recoveryRetry346').click();
const started=Date.now(); let cardText='';
while(Date.now()-started<6000){cardText=await p.locator('#recoveryMsg346').evaluate(e=>(e.textContent||'').trim());
  if(/Reloading this source|Source reloaded/.test(cardText))break; await new Promise(r=>setTimeout(r,100));}
assert.ok(/Reloading this source|Source reloaded/.test(cardText),'pressing Retry on a playable file still runs a retry ('+JSON.stringify(cardText)+')');
assert.deepEqual(errors,[]);
console.log('PASS Retry is offered for a file that has bytes and left out for an empty one');
});
