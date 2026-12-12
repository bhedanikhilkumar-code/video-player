const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
// The recovery card offers "Retry this source" to reload the open source. For a file with nothing in it that
// button cannot work: reloading reads the same empty file and ends in the same message telling the user to choose
// another file. Round 5576 left Retry out for an empty file and kept it for a file that has bytes.
// Round 8673 measured the rest: a File picked out of an input is a snapshot - replacing the file on disk with a
// complete valid mp4 left files[0].size at 0 and at 1840, and the reload ended in the same failure both times - so
// the rule is one sentence for every snapshot source instead of two that happened to agree: no Retry, because
// trying again reads the same bytes. The row's own Play re-opens the file, which is the press the Retry made.
// A link is not a snapshot, so it keeps its Retry; round 5571 covers that a link's retry still runs and cancels.
const retryHidden=()=>p.locator('#recoveryRetry346').evaluate(b=>b.hidden);
const card=()=>p.locator('#recoveryMsg346').evaluate(e=>(e.textContent||'').trim());
function wav(ms){const n=Math.round(8*ms),b=Buffer.alloc(44+n*2);b.write('RIFF',0);b.writeUInt32LE(36+n*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(8000,24);b.writeUInt32LE(16000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);return b;}

// 1. Empty file: nothing to reload, so the card offers only the choice it can keep.
await p.locator('#lpFile').setInputFiles({name:'empty5576.mp4',mimeType:'video/mp4',buffer:Buffer.alloc(0)});
await p.waitForFunction(()=>/0 bytes/.test(document.getElementById('lpSessionMsg').textContent));
assert.equal(await retryHidden(),true,'an empty file gets no Retry button');
assert.equal(await card(),'This file is empty (0 bytes). Choose another file.','the card still tells the user what to do instead');

// 2. A file with bytes but no playable media: the same snapshot, so the same answer (round 8673).
await p.locator('#lpFile').setInputFiles({name:'junk5576.mp4',mimeType:'video/mp4',buffer:Buffer.from(new Uint8Array([1,2,3,4,5,6,7,8]))});
// round 5593: a file whose bytes are not media says so instead of the generic line.
await p.waitForFunction(()=>/not a video or audio file/i.test(document.getElementById('lpSessionMsg').textContent));
assert.equal(await retryHidden(),true,'a file with bytes but no media gets no Retry either');
assert.match(await card(),/not a video or audio file/,'and the card says what the file is ('+await card()+')');

// 3. A playable local file is a snapshot too: no Retry, and the row's Play is the way back to it.
await p.locator('#lpFile').setInputFiles({name:'good5576.wav',mimeType:'audio/wav',buffer:Buffer.from(wav(60))});
await p.waitForFunction(()=>Number.isFinite(document.getElementById('lpVideo').duration));
assert.equal(await retryHidden(),true,'a playable file is a snapshot too, so no Retry');
assert.equal(await p.locator('#lpQueue li button[data-file-index]').first().evaluate(b=>b.disabled),false,'and the row Play re-opens it');

// 4. A link is not a snapshot: the bytes behind the address can change, so its Retry stays.
await p.evaluate(()=>{document.getElementById('lpLinkIn303').value='http://127.0.0.1:1/nothing.mp4';document.getElementById('lpLinkGo303').click();});
await p.waitForTimeout(2600);
assert.equal(await retryHidden(),false,'a link keeps its Retry');
assert.deepEqual(errors,[]);
console.log('PASS Retry is left out for every snapshot source and kept for a link');
});
