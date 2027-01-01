const assert=require('node:assert/strict');
function wav(sec,rate=8000){const n=sec*rate,b=Buffer.alloc(44+n*2);b.write('RIFF',0);b.writeUInt32LE(36+n*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);for(let i=0;i<n;i++)b.writeInt16LE(Math.round(3000*Math.sin(i/8)),44+i*2);return b;}
require('./round538-harness.cjs')(async({p})=>{
  await p.locator('#lpFile').setInputFiles({name:'song.wav',mimeType:'audio/wav',buffer:wav(20)});
  await p.waitForFunction(()=>lpVideo.readyState>=1&&lpVideo.duration>10);
  await p.evaluate(()=>{document.documentElement.style.scrollBehavior='auto';document.getElementById('lpSeekBar').scrollIntoView({block:'center'});});
  await p.waitForTimeout(300);
  const box=await p.locator('#lpSeekBar').boundingBox();
  await p.mouse.move(box.x+2,box.y+box.height/2);
  await p.waitForFunction(()=>!document.getElementById('lpThumb').hidden,null,{timeout:10000});
  await p.waitForTimeout(800);
  await p.waitForFunction(()=>!document.getElementById('lpThumb').hidden,null,{timeout:10000});
  const t=await p.locator('#lpThumb').boundingBox();
  assert.ok(t,'thumb box');
  assert.ok(t.x>=box.x-1,'bubble overflows the left edge of the bar: '+JSON.stringify({t,box}));
  await p.mouse.move(box.x+box.width-2,box.y+box.height/2);
  await p.waitForTimeout(400);
  await p.waitForFunction(()=>!document.getElementById('lpThumb').hidden,null,{timeout:10000});
  const t2=await p.locator('#lpThumb').boundingBox();
  assert.ok(t2.x+t2.width<=box.x+box.width+1,'bubble overflows the right edge of the bar: '+JSON.stringify({t2,box}));
  console.log('PASS hover bubble stays inside the seek bar at both ends');
}).catch(e=>{console.error(e);process.exitCode=1});
