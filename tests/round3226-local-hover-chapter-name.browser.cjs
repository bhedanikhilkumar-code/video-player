const assert=require('node:assert/strict');
function wav(sec,rate=8000){const n=sec*rate,b=Buffer.alloc(44+n*2);b.write('RIFF',0);b.writeUInt32LE(36+n*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);for(let i=0;i<n;i++)b.writeInt16LE(Math.round(3000*Math.sin(i/8)),44+i*2);return b;}
require('./round538-harness.cjs')(async({p,boot})=>{
  const f=wav(20),size=f.length;
  await p.evaluate(sz=>{const o={};o['song.wav|'+sz]=[{t:5,n:'Verse'}];localStorage.setItem('vp-chapters.v1',JSON.stringify(o));},size);
  await boot();
  await p.locator('#lpFile').setInputFiles({name:'song.wav',mimeType:'audio/wav',buffer:f});
  await p.waitForFunction(()=>lpVideo.readyState>=1&&lpVideo.duration>10);
  await p.evaluate(()=>{document.documentElement.style.scrollBehavior='auto';document.getElementById('lpSeekBar').scrollIntoView({block:'center'});});
  await p.waitForTimeout(300);
  const box=await p.locator('#lpSeekBar').boundingBox();
  await p.mouse.move(box.x+box.width*0.5,box.y+box.height/2);
  await p.waitForFunction(()=>!document.getElementById('lpThumb').hidden,null,{timeout:10000});
  await p.waitForTimeout(500);
  const inChap=await p.evaluate(()=>document.getElementById('lpThumbT').textContent);
  assert.ok(inChap.includes('Verse'),'hover inside a named chapter names it: '+inChap);
  await p.mouse.move(box.x+box.width*0.05,box.y+box.height/2);
  await p.waitForTimeout(500);
  const outChap=await p.evaluate(()=>document.getElementById('lpThumbT').textContent);
  assert.ok(!outChap.includes('Verse'),'hover before the chapter shows a plain time: '+outChap);
  console.log('PASS local hover bubble names the chapter under the cursor:',JSON.stringify({inChap,outChap}));
}).catch(e=>{console.error(e);process.exitCode=1});
