const assert=require('node:assert/strict');
function wav(sec,rate=8000){const n=sec*rate,b=Buffer.alloc(44+n*2);b.write('RIFF',0);b.writeUInt32LE(36+n*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);for(let i=0;i<n;i++)b.writeInt16LE(Math.round(3000*Math.sin(i/8)),44+i*2);return b;}
require('./round538-harness.cjs')(async({p})=>{
  await p.locator('#lpFile').setInputFiles({name:'owned-tone.wav',mimeType:'audio/wav',buffer:wav(8)});
  await p.waitForFunction(()=>lpVideo.readyState>=1&&lpVideo.duration>7);
  await p.evaluate(()=>{lpVideo.muted=true;lpVideo.currentTime=0;});
  await p.evaluate(()=>document.getElementById('clipA277').click());
  await p.evaluate(()=>{lpVideo.currentTime=4;});
  await p.waitForFunction(()=>Math.abs(lpVideo.currentTime-4)<0.1);
  await p.evaluate(()=>document.getElementById('clipB277').click());
  await p.evaluate(()=>{lpVideo.currentTime=0;});
  await p.waitForFunction(()=>Math.abs(lpVideo.currentTime)<0.1);
  await p.evaluate(()=>document.getElementById('clipGo277').click());
  await p.waitForFunction(()=>/\(\d+%\)/.test(document.getElementById('clipState277').textContent),null,{timeout:8000});
  const txt=await p.evaluate(()=>document.getElementById('clipState277').textContent);
  assert.match(txt,/\d+:\d\d \/ 0:04 \(\d+%\)/);
  console.log('PASS clip recording shows elapsed / total and a percentage while it runs');
}).catch(e=>{console.error(e);process.exitCode=1;});
