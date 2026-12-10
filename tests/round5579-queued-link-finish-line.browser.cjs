const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
// Opening a queued media link puts "Source opened. Press Play if playback does not start." in
// the queue's line. It was never cleared: it stayed there while the link played, and when the
// link reached its end with another one queued it was still there, describing the opposite of
// what had happened. The line now steps aside when playback starts, and a finished link with
// another queued says it finished. Round 5579.
function wav(ms){const n=Math.round(8*ms),b=Buffer.alloc(44+n*2);b.write('RIFF',0);b.writeUInt32LE(36+n*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(8000,24);b.writeUInt32LE(16000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);return b;}
const clip=wav(300);
await p.context().route('http://media5579.test/**',r=>r.fulfill({status:200,contentType:'audio/wav',body:clip}));
{
const qmsg=()=>p.locator('#mediaQueueMsg347').evaluate(e=>(e.textContent||'').trim());
await p.evaluate(()=>{window.__vpMediaQueue349.append([{url:'http://media5579.test/a5579.wav',name:'a5579'},{url:'http://media5579.test/b5579.wav',name:'b5579'}]);});
await p.locator('#mediaLinkQueue347').evaluate(d=>{d.open=true;});
const rows=p.locator('#mediaLinkQueueRows347 li');
await p.waitForFunction(()=>document.querySelectorAll('#mediaLinkQueueRows347 li').length===2);
await rows.first().locator('button').first().click();
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return /^https?:/.test(v.getAttribute('src')||'')&&v.readyState>=1;},null,{timeout:10000});
if(await p.locator('#lpVideo').evaluate(v=>v.paused)) await p.locator('#lpPlayPauseBtn').click();
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return v.currentTime>0.05||v.ended;},null,{timeout:10000});
const playing=await qmsg();
assert.ok(!/Source opened/.test(playing),'the opening line steps aside once the link is playing ('+JSON.stringify(playing)+')');
await p.waitForFunction(()=>document.getElementById('lpVideo').ended,null,{timeout:10000});
await new Promise(r=>setTimeout(r,300));
const done=await qmsg();
assert.ok(!/Source opened/.test(done),'a finished link is not still described as just opened ('+JSON.stringify(done)+')');
assert.ok(/finished/i.test(done),'a finished link with another queued says it finished ('+JSON.stringify(done)+')');
assert.deepEqual(errors,[]);
console.log('PASS the queued link line follows what the link is doing: '+JSON.stringify({playing,done}));
}
});
