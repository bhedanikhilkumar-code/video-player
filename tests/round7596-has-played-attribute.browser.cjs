// Round 7596: a mid-playback drop and a file that never decoded both arrive as MediaError 4, and the card
// cannot tell them apart from the error alone. The player now says whether this source ever produced a frame:
// data-hasplayed "yes" once playback started, "no" for a fresh source and for one that never played.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7596-has-played-attribute.browser.cjs
const assert=require('node:assert/strict'),run=require('./round445-harness.cjs');
run(async({p,boot,bytes,errors})=>{
  await boot();
  const state=()=>p.evaluate(()=>document.querySelector('#lpVideo').dataset.hasplayed);
  assert.equal(await state(),'no','a fresh page has played nothing: '+await state());
  const b64=bytes.toString('base64');
  await p.evaluate(async ({b64})=>{
    const bin=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
    const f=new File([bin],'A.mp4',{type:'video/mp4',lastModified:1700000000000});
    const dt=new DataTransfer(); dt.items.add(f);
    const inp=document.querySelector('#lpFile'); inp.files=dt.files; inp.dispatchEvent(new Event('change',{bubbles:true}));
  },{b64});
  await p.waitForFunction(()=>document.querySelector('#lpVideo').readyState>=2);
  await p.waitForTimeout(300);
  assert.equal(await state(),'no','a source that is loaded but has not played yet: '+await state());
  await p.evaluate(()=>{document.querySelector('#lpVideo').play();});
  await p.waitForFunction(()=>document.querySelector('#lpVideo').dataset.hasplayed==='yes',null,{timeout:6000});
  assert.equal(await state(),'yes','playing a frame says so: '+await state());
  await p.evaluate(()=>{document.querySelector('#lpVideo').pause();document.querySelector('#lpVideo').currentTime=20;});
  await p.waitForTimeout(400);
  assert.equal(await state(),'yes','and a pause or a seek does not take it back: '+await state());
  await p.evaluate(async ()=>{
    const f=new File([new Uint8Array([1,2,3,4,5,6,7,8])],'bad.mp4',{type:'video/mp4',lastModified:1700000000001});
    const dt=new DataTransfer(); dt.items.add(f);
    const inp=document.querySelector('#lpFile'); inp.files=dt.files; inp.dispatchEvent(new Event('change',{bubbles:true}));
  });
  await p.waitForTimeout(1500);
  assert.equal(await state(),'no','a source that never played is not marked as played: '+await state());
  console.log('PASS: the player says whether this source ever produced a frame');
});
