const assert=require('node:assert/strict');
function wav(sec,rate=8000){const n=sec*rate,b=Buffer.alloc(44+n*2);b.write('RIFF',0);b.writeUInt32LE(36+n*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);for(let i=0;i<n;i++)b.writeInt16LE(Math.round(3000*Math.sin(i/8)),44+i*2);return b;}
require('./round538-harness.cjs')(async({p})=>{
  await p.locator('#lpFile').setInputFiles({name:'owned-tone.wav',mimeType:'audio/wav',buffer:wav(8)});
  await p.waitForFunction(()=>lpVideo.readyState>=1&&lpVideo.duration>7);
  await p.evaluate(()=>{lpVideo.muted=true;});
  const set=async(id,val)=>{await p.evaluate(([i,x])=>{const e=document.getElementById(i);e.value=x;e.dispatchEvent(new Event('change',{bubbles:true}));},[id,val]);};
  const msg=()=>p.evaluate(()=>document.getElementById('lpLoopMsg').textContent);
  await set('lpLoopBT','0:05');assert.match(await msg(),/start first/i,'B needs A first');
  await set('lpLoopAT','0:02');await set('lpLoopBT','0:02');
  assert.match(await msg(),/after A/i,'B must be at least half a second after A');
  await set('lpLoopBT','0:04');
  assert.match(await msg(),/A 0:02.*B 0:04/,'loop text shows the range: '+await msg());
  await p.evaluate(()=>{lpVideo.currentTime=3.5;lpVideo.play();});
  await p.waitForFunction(()=>lpVideo.currentTime>=2&&lpVideo.currentTime<3.2&&!lpVideo.paused||false,null,{timeout:8000});
  await set('lpLoopAT','9:99');assert.match(await msg(),/1:23/,'a time past the file is refused');
  console.log('PASS typed loop start and end set the loop, with validation');
}).catch(e=>{console.error(e);process.exitCode=1;});
