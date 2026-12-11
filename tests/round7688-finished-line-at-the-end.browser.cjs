// Round 7688: a local file that reached its end looked exactly like one paused on the last frame - the element
// is paused at the end in both cases - so "watched it" and "stopped in the last second" were told apart only by
// the play control. The player line now says "Finished - press play to watch again." while the file sits at its
// end, and only then: playing, seeking back or opening another file clears it, and a queue that moves on to the
// next file never shows it at all.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7688-finished-line-at-the-end.browser.cjs
const assert=require('node:assert/strict'),run=require('./round445-harness.cjs');
const ENDED='Finished - press play to watch again.';
run(async({p,boot,bytes,errors})=>{
  await boot();
  const b64=bytes.toString('base64');
  const pick=async(names)=>p.evaluate(async ({b64,names})=>{
    const bin=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
    const dt=new DataTransfer();
    names.forEach(n=>dt.items.add(new File([bin],n,{type:'video/mp4',lastModified:1700000000000})));
    const inp=document.querySelector('#lpFile'); inp.files=dt.files; inp.dispatchEvent(new Event('change',{bubbles:true}));
  },{b64,names});
  const line=()=>p.evaluate(()=>((document.getElementById('lpSessionMsg')||{}).textContent||'').replace(/\s+/g,' ').trim());
  const atEnd=async()=>{await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.muted=true;v.currentTime=v.duration-0.35;v.play();});
    await p.waitForFunction(()=>document.querySelector('#lpVideo').ended===true,null,{timeout:10000}); await p.waitForTimeout(350);};

  // One file: it says so at the end, and pressing play takes the line away again.
  await pick(['A.mp4']);
  await p.waitForFunction(()=>document.querySelector('#lpVideo').readyState>=2);
  await p.waitForTimeout(400);
  assert.ok(!/Finished/.test(await line()),'no finished line before the end: "'+await line()+'"');
  await atEnd();
  assert.equal(await line(),ENDED,'at the end of the file the line says so: "'+await line()+'"');

  await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.muted=true;v.play();});
  await p.waitForTimeout(600);
  assert.ok(!/Finished/.test(await line()),'playing again clears it: "'+await line()+'"');

  // At the end again, then seek back: the line goes with the seek.
  await p.evaluate(()=>document.querySelector('#lpVideo').pause());
  await atEnd();
  assert.equal(await line(),ENDED,'it comes back when the file ends again: "'+await line()+'"');
  await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.pause();v.currentTime=10;});
  await p.waitForTimeout(500);
  assert.ok(!/Finished/.test(await line()),'seeking back clears it: "'+await line()+'"');

  // A queue that moves on to the next file must never show it: the true statement there is that the next
  // clip is playing. The line is watched across the handover rather than read after it, because a line that
  // flashed for a frame is still a line the person could have seen.
  await pick(['A.mp4','B.mp4']);
  await p.waitForTimeout(900);
  const seen=[];
  await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.muted=true;v.currentTime=v.duration-0.35;v.play();});
  for(let i=0;i<26;i++){ await p.waitForTimeout(120); seen.push(await line()); }
  assert.ok(!seen.some(s=>/Finished/.test(s)),'when the queue moves on, the finished line never appears: '+JSON.stringify(seen.filter(s=>/Finished/.test(s))));
  assert.ok(seen.some(s=>/File 2 of 2/.test(s)),'and the next file is the one on screen: '+JSON.stringify(seen.slice(-2)));

  // Opening a different file clears it too.
  await pick(['C.mp4']);
  await p.waitForTimeout(900);
  assert.ok(!/Finished/.test(await line()),'a newly opened file has no finished line: "'+await line()+'"');

  assert.deepEqual(errors,[]);
  console.log('PASS the finished line appears only while the file sits at its end, and every way out clears it');
});
