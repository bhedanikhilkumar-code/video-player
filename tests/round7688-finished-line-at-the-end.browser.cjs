// Round 7688: a local file that reached its end looked exactly like one paused on the last frame - the element
// is paused at the end in both cases - so "watched it" and "stopped in the last second" were told apart only by
// the play control. The player line now says "Finished - press play to watch again." while the file sits at its
// end, and only then: playing, seeking back or opening another file clears it, and a queue that moves on to the
// next file never shows it at all.
// Round 8801 adds the two clears that matter most when something else is on screen, and records the conclusion
// about the state line itself: a file that cannot load must never sit under a finished line (two stories at
// once), a loop that restarts the clip must never show it, and apart from the ended line there is nothing true
// for the line to say - paused, seeking and playing are all "nothing is happening" or "the picture shows it",
// and the play control already carries the state.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7688-finished-line-at-the-end.browser.cjs
const assert=require('node:assert/strict'),run=require('./round445-harness.cjs');
const ENDED='Finished - press play to watch again.';
run(async({p,boot,bytes,errors})=>{
  await boot();
  const b64=bytes.toString('base64');
  const pick=async(list)=>p.evaluate(async ({b64,list})=>{
    const bin=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
    const dt=new DataTransfer();
    list.forEach(o=>dt.items.add(o.bad
      ? new File([new TextEncoder().encode('not a video\n'.repeat(40))],o.name,{type:'video/mp4',lastModified:1700000000000})
      : new File([bin],o.name,{type:'video/mp4',lastModified:1700000000000})));
    const inp=document.querySelector('#lpFile'); inp.files=dt.files; inp.dispatchEvent(new Event('change',{bubbles:true}));
  },{b64,list});
  const line=()=>p.evaluate(()=>((document.getElementById('lpSessionMsg')||{}).textContent||'').replace(/\s+/g,' ').trim());
  const errLine=()=>p.evaluate(()=>{const e=document.getElementById('lpFileErr');return e&&!e.hidden?(e.textContent||'').trim():null;});
  const atEnd=async()=>{await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.muted=true;v.currentTime=v.duration-0.35;v.play();});
    await p.waitForFunction(()=>document.querySelector('#lpVideo').ended===true,null,{timeout:10000}); await p.waitForTimeout(350);};

  // One file: it says so at the end, and pressing play takes the line away again.
  await pick([{name:'A.mp4'}]);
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

  // Round 8801: a file that cannot load must never sit under a finished line. The app would be telling two
  // stories at once - one that the last clip finished, one that this one failed.
  await atEnd();
  assert.equal(await line(),ENDED,'the finished line is up before the failing file is opened');
  await pick([{name:'Broken.mp4',bad:true}]);
  await p.waitForTimeout(1800);
  assert.ok(!/Finished/.test(await line()),'opening a file that cannot load clears the finished line: "'+await line()+'"');
  assert.ok(await errLine(),'and the failure is what is on screen: "'+await errLine()+'"');

  // Round 8801: a loop that restarts the clip never shows it either.
  await pick([{name:'B.mp4'}]);
  await p.waitForFunction(()=>document.querySelector('#lpVideo').readyState>=2);
  await p.waitForTimeout(500);
  await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.pause();v.currentTime=2;document.getElementById('lpSetA').click();});
  await p.waitForTimeout(200);
  await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.pause();v.currentTime=4;document.getElementById('lpSetB').click();});
  await p.waitForTimeout(300);
  const seenLoop=[];
  await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.muted=true;v.currentTime=3.7;v.play();});
  for(let i=0;i<20;i++){ await p.waitForTimeout(120); seenLoop.push(await line()); }
  assert.ok(!seenLoop.some(s=>/Finished/.test(s)),'a looping clip never shows the finished line: '+JSON.stringify(seenLoop.filter(s=>/Finished/.test(s))));
  await p.evaluate(()=>document.querySelector('#lpVideo').pause());

  // A queue that moves on to the next file must never show it: the true statement there is that the next
  // clip is playing. The line is watched across the handover rather than read after it, because a line that
  // flashed for a frame is still a line the person could have seen.
  await pick([{name:'C.mp4'},{name:'D.mp4'}]);
  await p.waitForTimeout(900);
  const seen=[];
  await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.muted=true;v.currentTime=v.duration-0.35;v.play();});
  for(let i=0;i<26;i++){ await p.waitForTimeout(120); seen.push(await line()); }
  assert.ok(!seen.some(s=>/Finished/.test(s)),'when the queue moves on, the finished line never appears: '+JSON.stringify(seen.filter(s=>/Finished/.test(s))));
  assert.ok(seen.some(s=>/File 2 of 2/.test(s)),'and the next file is the one on screen: '+JSON.stringify(seen.slice(-2)));

  // Opening a different file clears it too.
  await pick([{name:'E.mp4'}]);
  await p.waitForTimeout(900);
  assert.ok(!/Finished/.test(await line()),'a newly opened file has no finished line: "'+await line()+'"');

  // Round 8801, the state line itself: apart from the ended line it has nothing to say. A paused file, a
  // seeked file and a playing file all read as the file line, because the play control already carries the
  // state and a second copy of it would be noise.
  await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.muted=true;v.currentTime=8;v.play();});
  await p.waitForTimeout(700);
  assert.match(await line(),/^File 1 of 1: E\.mp4/,'playing says which file is open, nothing more: "'+await line()+'"');
  await p.evaluate(()=>document.querySelector('#lpVideo').pause());
  await p.waitForTimeout(400);
  assert.match(await line(),/^File 1 of 1: E\.mp4/,'a paused file adds no state line of its own: "'+await line()+'"');

  assert.deepEqual(errors,[]);
  console.log('PASS the finished line appears only while the file sits at its end, every way out clears it, and the line says nothing else');
});
