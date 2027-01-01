const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// A zero-byte file is not an unsupported format, but the player used to say it was:
// picking an empty file ended in "This file could not be played. Try a format your
// browser supports or choose Next file.", which sends the user off to transcode a file
// that has nothing in it. The message now names what is actually wrong.
const out=await p.evaluate(async()=>{
 const input=document.getElementById('lpFile'), msg=document.getElementById('lpSessionMsg');
 const dt=new DataTransfer();
 dt.items.add(new File([], 'clip5548.mp4', {type:'video/mp4'}));
 input.files=dt.files;
 input.dispatchEvent(new Event('change',{bubbles:true}));
 const seen=[];
 const started=Date.now();
 while(Date.now()-started<6000){
   const t=(msg.textContent||'').trim();
   if(t&&seen[seen.length-1]!==t) seen.push(t);
   if(/bytes|could not be played/i.test(t)) break;
   await new Promise(r=>setTimeout(r,100));
 }
 return {seen,after:(msg.textContent||'').trim()};
});
assert.ok(/0 bytes/.test(out.after),'the message names the empty file, got: '+JSON.stringify(out));
assert.ok(!/format your browser supports/i.test(out.after),'the message does not send the user to a format that cannot help, got: '+JSON.stringify(out));
// The general failure message must still be the general one for a file that has bytes in
// it but no playable media: the empty-file wording is only for a file with nothing in it.
const other=await p.evaluate(async()=>{
 const input=document.getElementById('lpFile'), msg=document.getElementById('lpSessionMsg');
 const dt=new DataTransfer();
 // round 5593 sniffs the first bytes: an mp4 ftyp box makes this media that will not decode, so
 // the general message is the one that lands and the test does not race the sniff.
 dt.items.add(new File([new Uint8Array([0,0,0,0x18,0x66,0x74,0x79,0x70,0x6d,0x70,0x34,0x32,0,0,0,0,1,2,3,4,5,6,7,8])], 'junk5548.mp4', {type:'video/mp4'}));
 input.files=dt.files; input.dispatchEvent(new Event('change',{bubbles:true}));
 const started=Date.now();
 while(Date.now()-started<6000){
   const t=(msg.textContent||'').trim();
   if(/could not be played|is empty/i.test(t)) break;
   await new Promise(r=>setTimeout(r,100));
 }
 return (msg.textContent||'').trim();
});
assert.ok(/could not be played/i.test(other),'a file with bytes but no playable media still gets the general message, got: '+other);
assert.ok(!/is empty/i.test(other),'a non-empty file is never called empty, got: '+other);
assert.deepEqual(errors,[]);
console.log('PASS an empty file is reported as empty, not as an unsupported format: '+out.after);
});
