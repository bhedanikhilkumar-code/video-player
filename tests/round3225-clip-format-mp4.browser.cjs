const assert=require('node:assert/strict');
function wav(sec,rate=8000){const n=sec*rate,b=Buffer.alloc(44+n*2);b.write('RIFF',0);b.writeUInt32LE(36+n*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);for(let i=0;i<n;i++)b.writeInt16LE(Math.round(3000*Math.sin(i/8)),44+i*2);return b;}
require('./round538-harness.cjs')(async({p})=>{
  await p.locator('#lpFile').setInputFiles({name:'song.wav',mimeType:'audio/wav',buffer:wav(20)});
  await p.waitForFunction(()=>lpVideo.readyState>=1&&lpVideo.duration>10);
  await p.evaluate(()=>{lpVideo.muted=true;});
  const set=async(id,val)=>{await p.evaluate(([i,x])=>{const e=document.getElementById(i);e.value=x;e.dispatchEvent(new Event('change',{bubbles:true}));},[id,val]);};
  await set('clipAT277','0:02');await set('clipBT277','0:03');
  await set('clipFmt586','mp4');
  await p.evaluate(()=>document.getElementById('clipGo277').click());
  await p.waitForFunction(()=>!document.getElementById('clipSave277').hidden,null,{timeout:15000});
  const r=await p.evaluate(async()=>{const a=document.getElementById('clipSave277');const u=new Uint8Array(await (await fetch(a.href)).arrayBuffer());return {name:a.getAttribute('download'),magic:String.fromCharCode(u[4],u[5],u[6],u[7])};});
  assert.equal(r.name,'song-clip-0m02s-to-0m03s.mp4');
  assert.equal(r.magic,'ftyp','MP4 container: '+r.magic);
  await set('clipFmt586','webm');
  await p.evaluate(()=>document.getElementById('clipGo277').click());
  await p.waitForFunction(()=>!document.getElementById('clipSave277').hidden&&document.getElementById('clipSave277').getAttribute('download').endsWith('.webm'),null,{timeout:15000});
  const r2=await p.evaluate(async()=>{const a=document.getElementById('clipSave277');const u=new Uint8Array(await (await fetch(a.href)).arrayBuffer());return {name:a.getAttribute('download'),magic:[u[0],u[1],u[2],u[3]].map(b=>b.toString(16).padStart(2,'0')).join('')};});
  assert.equal(r2.name,'song-clip-0m02s-to-0m03s.webm');
  assert.equal(r2.magic,'1a45dfa3','WebM EBML magic: '+r2.magic);
  console.log('PASS clip format choice: MP4 records a real MP4, WebM stays the default');
}).catch(e=>{console.error(e);process.exitCode=1});
