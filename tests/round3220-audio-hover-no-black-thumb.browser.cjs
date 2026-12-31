const assert=require('node:assert/strict');
function wav(sec,rate=8000){const n=sec*rate,b=Buffer.alloc(44+n*2);b.write('RIFF',0);b.writeUInt32LE(36+n*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);for(let i=0;i<n;i++)b.writeInt16LE(Math.round(3000*Math.sin(i/8)),44+i*2);return b;}
require('./round538-harness.cjs')(async({p})=>{
  await p.locator('#lpFile').setInputFiles({name:'song.wav',mimeType:'audio/wav',buffer:wav(20)});
  await p.waitForFunction(()=>lpVideo.readyState>=1&&lpVideo.duration>10);
  await p.evaluate(()=>{document.documentElement.style.scrollBehavior='auto';document.getElementById('lpSeekBar').scrollIntoView({block:'center'});});
  await p.waitForTimeout(300);
  const box=await p.locator('#lpSeekBar').boundingBox();
  assert.ok(box,'seek bar visible');
  await p.mouse.move(box.x+box.width*0.5,box.y+box.height/2);
  await p.waitForFunction(()=>!document.getElementById('lpThumb').hidden,null,{timeout:10000});
  await p.mouse.move(box.x+box.width*0.4,box.y+box.height/2);
  await p.waitForFunction(()=>{const t=document.getElementById('lpThumb');return t&&!t.hidden&&document.getElementById('lpThumbT').textContent!=='0:10';},null,{timeout:10000});
  const st=await p.evaluate(()=>({hidden:document.getElementById('lpThumb').hidden,canvasShown:getComputedStyle(document.getElementById('lpThumbCv')).display!=='none',label:document.getElementById('lpThumbT').textContent}));
  assert.equal(st.hidden,false,'hover bubble should show for audio: '+JSON.stringify(st));
  assert.equal(st.canvasShown,false,'audio file must not show a black canvas: '+JSON.stringify(st));
  assert.ok(/^\d+:\d{2}$/.test(st.label),'time label present: '+JSON.stringify(st));
  const tb=await p.locator('#lpThumb').boundingBox();
  assert.ok(tb&&tb.width>10&&tb.height>10,'time pill must be visible, got: '+JSON.stringify(tb));
  // A real video file keeps its canvas preview.
  const bytes=await p.evaluate(async()=>{
    const cv=document.createElement('canvas');cv.width=160;cv.height=90;const x=cv.getContext('2d');
    x.fillStyle='#2266aa';x.fillRect(0,0,160,90);
    const stream=cv.captureStream(10);
    const rec=new MediaRecorder(stream,{mimeType:'video/webm'});const chunks=[];
    rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
    const done=new Promise(r=>rec.onstop=r);
    rec.start();let i=0;
    await new Promise(r=>{const t=setInterval(()=>{x.fillStyle=i%2?'#2266aa':'#aa6622';x.fillRect(0,0,160,90);x.fillStyle='#fff';x.fillText(String(i++),20,40);if(i>15){clearInterval(t);r();}},80);});
    rec.stop();await done;
    const buf=await new Blob(chunks,{type:'video/webm'}).arrayBuffer();
    return Array.from(new Uint8Array(buf));
  });
  await p.locator('#lpFile').setInputFiles({name:'clip.webm',mimeType:'video/webm',buffer:Buffer.from(bytes)});
  await p.waitForFunction(()=>lpVideo.readyState>=2&&lpVideo.videoWidth>0);
  await p.evaluate(()=>{document.getElementById('lpSeekBar').scrollIntoView({block:'center'});});
  await p.waitForTimeout(300);
  const box2=await p.locator('#lpSeekBar').boundingBox();
  await p.mouse.move(box2.x+box2.width*0.5,box2.y+box2.height/2);
  await p.waitForFunction(()=>!document.getElementById('lpThumb').hidden,null,{timeout:10000});
  await p.waitForTimeout(800);
  const st2=await p.evaluate(()=>({canvasShown:getComputedStyle(document.getElementById('lpThumbCv')).display!=='none'}));
  assert.equal(st2.canvasShown,true,'video file keeps its canvas preview: '+JSON.stringify(st2));
  console.log('PASS hovering an audio file shows the time bubble without a black canvas; a video file keeps its frame preview');
}).catch(e=>{console.error(e);process.exitCode=1});
