const assert=require('node:assert/strict');
function wav(sec,rate=8000){const n=sec*rate,b=Buffer.alloc(44+n*2);b.write('RIFF',0);b.writeUInt32LE(36+n*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);for(let i=0;i<n;i++)b.writeInt16LE(Math.round(3000*Math.sin(i/8)),44+i*2);return b;}
require('./round538-harness.cjs')(async({p})=>{
  await p.locator('#lpFile').setInputFiles({name:'owned-tone.wav',mimeType:'audio/wav',buffer:wav(8)});
  await p.waitForFunction(()=>lpVideo.readyState>=1&&lpVideo.duration>7);
  await p.evaluate(()=>{lpVideo.muted=true;});
  const set=async(id,val)=>{await p.evaluate(([i,x])=>{const e=document.getElementById(i);e.value=x;e.dispatchEvent(new Event('change',{bubbles:true}));},[id,val]);};
  // Queue two ranges: 0:01-0:02 as video, 0:03-0:04 as audio only.
  await set('clipAT277','0:01');await set('clipBT277','0:02');
  await p.evaluate(()=>document.getElementById('clipAddB585').click());
  await set('clipAT277','0:03');await set('clipBT277','0:04');
  await p.evaluate(()=>{document.getElementById('clipAudio277').checked=true;});
  await p.evaluate(()=>document.getElementById('clipAddB585').click());
  assert.equal(await p.locator('#clipBatchList585 li').count(),2,'two ranges queued');
  assert.match(await p.locator('#clipBatchGo585').textContent(),/\(2\)/);
  // Removing one and re-adding keeps the list editable.
  await p.evaluate(()=>document.querySelector('#clipBatchList585 li [aria-label^="Remove batch range"]').click());
  assert.equal(await p.locator('#clipBatchList585 li').count(),1);
  await set('clipAT277','0:01');await set('clipBT277','0:02');
  await p.evaluate(()=>{document.getElementById('clipAudio277').checked=false;});
  await p.evaluate(()=>document.getElementById('clipAddB585').click());
  await p.evaluate(()=>document.getElementById('clipBatchGo585').click());
  await p.waitForFunction(()=>/1 of 2/.test(document.getElementById('clipState277').textContent),null,{timeout:10000});
  await p.waitForFunction(()=>document.querySelectorAll('#clipBatchOut585 a').length===2,null,{timeout:30000});
  const names=await p.evaluate(()=>[...document.querySelectorAll('#clipBatchOut585 a')].map(a=>a.getAttribute('download')));
  assert.deepEqual(names,['owned-tone-clip-audio-1.webm','owned-tone-clip-2.webm']);
  const sizes=await p.evaluate(()=>Promise.all([...document.querySelectorAll('#clipBatchOut585 a')].map(a=>fetch(a.href).then(r=>r.blob()).then(b=>b.size))));
  assert.ok(sizes.every(s=>s>100),'every batch clip has real bytes: '+sizes);
  assert.match(await p.evaluate(()=>document.getElementById('clipState277').textContent),/Batch ready/);
  console.log('PASS clip batch: queue, edit, "1 of 2" progress, two named save links with real bytes');
}).catch(e=>{console.error(e);process.exitCode=1});
