const assert=require('node:assert/strict');
function wav(sec,rate=8000){const n=sec*rate,b=Buffer.alloc(44+n*2);b.write('RIFF',0);b.writeUInt32LE(36+n*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);for(let i=0;i<n;i++)b.writeInt16LE(Math.round(3000*Math.sin(i/8)),44+i*2);return b;}
require('./round538-harness.cjs')(async({p})=>{
  await p.locator('#lpFile').setInputFiles({name:'song.wav',mimeType:'audio/wav',buffer:wav(30)});
  await p.waitForFunction(()=>lpVideo.readyState>=1&&lpVideo.duration>20);
  await p.evaluate(()=>{lpVideo.muted=true;});
  await p.evaluate(()=>{document.getElementById('clipTypedTa586').value='0:02 - 0:04\n0:06 - 0:08';document.getElementById('clipTypedAdd586').click();});
  await p.waitForFunction(()=>document.querySelectorAll('#clipBatchList585 li').length===2);
  await p.evaluate(()=>{const m=document.getElementById('clipMerge586');m.checked=true;m.dispatchEvent(new Event('change',{bubbles:true}));});
  await p.evaluate(()=>document.getElementById('clipBatchGo585').click());
  await p.waitForFunction(()=>document.querySelectorAll('#clipBatchOut585 a').length===1,null,{timeout:30000});
  const r=await p.evaluate(async()=>{const a=document.querySelector('#clipBatchOut585 a');const buf=await (await fetch(a.href)).arrayBuffer();return {name:a.getAttribute('download'),size:buf.byteLength};});
  assert.equal(r.name,'song-merged.webm');
  assert.ok(r.size>500,'merged clip has real bytes: '+r.size);
  const state=await p.evaluate(()=>document.getElementById('clipState277').textContent);
  console.log('PASS queued ranges merge into one continuous clip, state:',JSON.stringify(state));
}).catch(e=>{console.error(e);process.exitCode=1});
