const assert=require('node:assert/strict');
function wav(sec,rate=8000){const n=sec*rate,b=Buffer.alloc(44+n*2);b.write('RIFF',0);b.writeUInt32LE(36+n*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);for(let i=0;i<n;i++)b.writeInt16LE(Math.round(3000*Math.sin(i/8)),44+i*2);return b;}
require('./round538-harness.cjs')(async({p})=>{
  /* w15 repair (round 17684): the clip card is built for video only now - measured, all six clip ids are absent with a WAV loaded and present with the mp4 - so this guard drives the video fixture the clip UI actually answers. */
  await p.locator('#lpFile').setInputFiles(require('./round548-video-fixture.cjs')());
  await p.waitForFunction(()=>lpVideo.readyState>=1&&lpVideo.duration>7);
  await p.evaluate(()=>{lpVideo.muted=true;});
  const set=async(id,val)=>{await p.evaluate(([i,x])=>{const e=document.getElementById(i);e.value=x;e.dispatchEvent(new Event('change',{bubbles:true}));},[id,val]);};
  // Queue a batch range, then start a single recording.
  await set('clipAT277','0:01');await set('clipBT277','0:02');
  await p.evaluate(()=>document.getElementById('clipAddB585').click());
  await set('clipAT277','0:01');await set('clipBT277','0:05');
  await p.evaluate(()=>document.getElementById('clipGo277').click());
  await p.waitForFunction(()=>/\(\d+%\)/.test(document.getElementById('clipState277').textContent),null,{timeout:8000});
  // Starting the batch mid-recording must be refused, not corrupt the shared recorder.
  await p.evaluate(()=>document.getElementById('clipBatchGo585').click());
  assert.match(await p.evaluate(()=>document.getElementById('clipState277').textContent),/Wait for the current clip/);
  // The single recording still finishes cleanly and the batch never ran.
  await p.waitForFunction(()=>!document.getElementById('clipSave277').hidden,null,{timeout:15000});
  assert.equal(await p.locator('#clipBatchOut585 a').count(),0,'no batch clips were recorded');
  // And the batch can still run afterwards.
  await p.evaluate(()=>document.getElementById('clipBatchGo585').click());
  await p.waitForFunction(()=>document.querySelectorAll('#clipBatchOut585 a').length===1,null,{timeout:30000});
  console.log('PASS batch recording is refused while a single clip is recording, then works');
}).catch(e=>{console.error(e);process.exitCode=1});
