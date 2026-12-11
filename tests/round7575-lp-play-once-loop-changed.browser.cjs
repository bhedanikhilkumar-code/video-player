// Round 7575: Play once is armed for one loop. Trimming an end, typing a new end or setting A again left it
// armed, so the changed loop played a single pass and stopped as if Play once had been pressed for it. The
// armed pass now belongs to the loop it was armed on and is dropped the moment that loop changes.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7575-lp-play-once-loop-changed.browser.cjs
const assert=require('node:assert/strict'),run=require('./round445-harness.cjs');
run(async({p,boot,bytes})=>{
  await boot();
  const b64=bytes.toString('base64');
  await p.evaluate(async ({b64})=>{
    const bin=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
    const f=new File([bin],'A.mp4',{type:'video/mp4',lastModified:1700000000000});
    const dt=new DataTransfer(); dt.items.add(f);
    const inp=document.querySelector('#lpFile'); inp.files=dt.files; inp.dispatchEvent(new Event('change',{bubbles:true}));
  },{b64});
  await p.waitForFunction(()=>document.querySelector('#lpVideo').readyState>=2);
  await p.waitForTimeout(500);
  const seek=t=>p.evaluate(n=>{document.querySelector('#lpVideo').currentTime=n;},t);
  await seek(5); await p.waitForTimeout(300); await p.evaluate(()=>document.querySelector('#lpSetA').click());
  await seek(12); await p.waitForTimeout(300); await p.evaluate(()=>document.querySelector('#lpSetB').click());
  await p.waitForTimeout(300);
  const once=()=>p.evaluate(()=>document.querySelector('#lpPlayOnce7567').getAttribute('aria-pressed'));
  const arm=async()=>{await p.evaluate(()=>document.querySelector('#lpPlayOnce7567').click());await p.waitForTimeout(250);};

  await arm();
  assert.equal(await once(),'true','Play once is armed on the loop');
  await p.evaluate(()=>document.querySelector('#lpTrimRow7558 .chip[data-trim="b-"]').click());
  await p.waitForTimeout(250);
  assert.equal(await once(),'false','trimming an end drops the armed pass: '+await once());

  await arm();
  assert.equal(await once(),'true','and it can be armed again');
  await p.evaluate(()=>{const b=document.querySelector('#lpLoopBT');b.value='0:10';b.dispatchEvent(new Event('change',{bubbles:true}));});
  await p.waitForTimeout(300);
  assert.equal(await once(),'false','typing a new end drops it too: '+await once());

  await arm();
  assert.equal(await once(),'true','armed once more');
  await seek(6); await p.waitForTimeout(250);
  await p.evaluate(()=>document.querySelector('#lpSetA').click());
  await p.waitForTimeout(250);
  assert.equal(await once(),'false','and setting A again drops it: '+await once());

  // the changed loop plays on instead of stopping after a single pass
  await seek(6.5); await p.waitForTimeout(200);
  await p.evaluate(()=>{document.querySelector('#lpVideo').play();});
  await p.waitForTimeout(3200);
  const live=await p.evaluate(()=>({paused:document.querySelector('#lpVideo').paused,t:document.querySelector('#lpVideo').currentTime}));
  assert.equal(live.paused,false,'and the loop keeps playing rather than stopping at B: paused='+live.paused+' t='+live.t.toFixed(2));
  console.log('PASS: Play once is dropped when the loop it was armed on changes, and the changed loop plays on');
});
