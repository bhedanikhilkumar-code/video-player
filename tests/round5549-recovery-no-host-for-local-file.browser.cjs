const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// The local playback recovery panel told a user who picked a file off their own device
// that "The host may also block playback on other sites". There is no host and no other
// site in that case. The host clause belongs to a direct link only.
const local=await p.evaluate(async()=>{
 const input=document.getElementById('lpFile');
 const dt=new DataTransfer();
 // round 5593 sniffs the first bytes; an mp4 ftyp box keeps this a file that fails to decode,
 // which is the case this test is about.
 dt.items.add(new File([new Uint8Array([0,0,0,0x18,0x66,0x74,0x79,0x70,0x6d,0x70,0x34,0x32,0,0,0,0,1,2,3,4,5,6,7,8])], 'junk5549.mp4', {type:'video/mp4'}));
 input.files=dt.files; input.dispatchEvent(new Event('change',{bubbles:true}));
 const started=Date.now();
 while(Date.now()-started<6000){
   const t=(document.getElementById('recoveryMsg346').textContent||'').trim();
   if(/not supported|could not be decoded|connection failed/i.test(t)) break;
   await new Promise(r=>setTimeout(r,100));
 }
 return {msg:(document.getElementById('recoveryMsg346').textContent||'').trim(),src:document.getElementById('lpVideo').getAttribute('src')||''};
});
assert.ok(/^blob:/i.test(local.src),'the local file is open from a blob ('+JSON.stringify(local)+')');
assert.ok(/not supported/i.test(local.msg),'the panel still explains the failure ('+JSON.stringify(local)+')');
assert.ok(!/host/i.test(local.msg),'a local file is not blamed on a host ('+JSON.stringify(local)+')');
// A direct link is a different case: there the host clause is true and must stay.
const remote=await p.evaluate(async()=>{
 const v=document.getElementById('lpVideo');
 v.src='https://example.invalid/nothing-here-5549.mp4';
 v.load();
 const started=Date.now();
 while(Date.now()-started<9000){
   const t=(document.getElementById('recoveryMsg346').textContent||'').trim();
   if(/host|connection failed|could not be decoded/i.test(t)) break;
   await new Promise(r=>setTimeout(r,150));
 }
 return {msg:(document.getElementById('recoveryMsg346').textContent||'').trim(),err:v.error&&v.error.code};
});
assert.ok(/host/i.test(remote.msg),'a failing direct link still mentions the host ('+JSON.stringify(remote)+')');
assert.deepEqual(errors,[]);
console.log('PASS recovery panel blames a host only for a direct link, not for a local file');
});
