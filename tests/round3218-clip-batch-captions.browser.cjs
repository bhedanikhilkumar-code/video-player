const assert=require('node:assert/strict');
function wav(sec,rate=8000){const n=sec*rate,b=Buffer.alloc(44+n*2);b.write('RIFF',0);b.writeUInt32LE(36+n*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);for(let i=0;i<n;i++)b.writeInt16LE(Math.round(3000*Math.sin(i/8)),44+i*2);return b;}
require('./round538-harness.cjs')(async({p})=>{
  await p.locator('#lpFile').setInputFiles({name:'owned-tone.wav',mimeType:'audio/wav',buffer:wav(8)});
  await p.waitForFunction(()=>lpVideo.readyState>=1&&lpVideo.duration>7);
  const vtt='WEBVTT\n\n00:00:00.500 --> 00:00:01.500\nBefore the clip\n\n00:00:02.500 --> 00:00:04.000\nInside the clip\n\n00:00:05.000 --> 00:00:06.000\nAfter the clip\n';
  await p.locator('#lpSubFile').setInputFiles({name:'s.vtt',mimeType:'text/vtt',buffer:Buffer.from(vtt)});
  await p.waitForFunction(()=>{const t=document.querySelector('#lpVideo track');return t&&t.track&&t.track.cues&&t.track.cues.length===3;});
  await p.evaluate(()=>{lpVideo.muted=true;});
  const set=async(id,val)=>{await p.evaluate(([i,x])=>{const e=document.getElementById(i);e.value=x;e.dispatchEvent(new Event('change',{bubbles:true}));},[id,val]);};
  await set('clipAT277','0:02');await set('clipBT277','0:04');
  await p.evaluate(()=>document.getElementById('clipAddB585').click());
  await p.evaluate(()=>document.getElementById('clipBatchGo585').click());
  await p.waitForFunction(()=>document.querySelectorAll('#clipBatchOut585 a').length===2,null,{timeout:30000});
  const links=await p.evaluate(()=>[...document.querySelectorAll('#clipBatchOut585 a')].map(a=>a.getAttribute('download')));
  assert.deepEqual(links,['owned-tone-clip-1.webm','owned-tone-clip-1.vtt']);
  const text=await p.evaluate(async()=>{const a=[...document.querySelectorAll('#clipBatchOut585 a')].find(x=>x.getAttribute('download').endsWith('.vtt'));return (await fetch(a.href)).text();});
  assert.ok(text.startsWith('WEBVTT'));
  assert.ok(text.includes('00:00:00.500 --> 00:00:02.000\nInside the clip'),text);
  assert.ok(!/Before the clip|After the clip/.test(text),text);
  console.log('PASS batch clips offer captions cut to each range and shifted to start at 0');
}).catch(e=>{console.error(e);process.exitCode=1});
