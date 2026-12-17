// Round 7548: the per-file memories used to be keyed by the file name alone, so the rows an older build
// saved never match the new name+size+last-modified key. A file with a unique name adopts that legacy
// row (moved to its exact key, bare row pruned); an exact row always wins; and two files sharing a name
// are ambiguous, so neither adopts and both start fresh.
// Run: node tests/round7548-lp-adopt-legacy-name-key.browser.cjs
const assert=require('node:assert/strict'),run=require('./round445-harness.cjs');
run(async({p,boot,errors,bytes})=>{
  await boot();
  const b64=bytes.toString('base64'), SIZE=bytes.length;
  const pickMany=async(list)=>{
    await p.evaluate(async ({b64,list})=>{
      const dt=new DataTransfer();
      for(const it of list){
        const bin=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
        dt.items.add(new File([bin],it.name,{type:'video/mp4',lastModified:it.modified}));
      }
      const inp=document.querySelector('#lpFile'); inp.files=dt.files; inp.dispatchEvent(new Event('change',{bubbles:true}));
    },{b64,list});
    await p.waitForFunction(()=>document.querySelector('#lpVideo').readyState>=2);
    await p.waitForTimeout(700);
  };
  const pos=()=>p.evaluate(()=>document.querySelector('#lpVideo').currentTime);
  const name=()=>p.evaluate(()=>document.querySelector('#lpVideo').dataset.fileName276||'');
  const store=()=>p.evaluate(()=>{try{return JSON.parse(localStorage.getItem('vp-lp-pos.v1')||'{}');}catch(e){return null;}});
  const setStore=v=>p.evaluate(s=>localStorage.setItem('vp-lp-pos.v1',JSON.stringify(s)),v);

  await setStore({'Adopt.mp4':9});
  await pickMany([{name:'Adopt.mp4',modified:1700000000000}]);
  const pa=await pos();
  assert.ok(Math.abs(pa-9)<2,'a unique-name legacy resume point is adopted (got '+pa.toFixed(1)+'s)');
  const sa=await store();
  assert.equal(sa['Adopt.mp4'],undefined,'the bare legacy row is pruned');
  const pt7548 = sa['Adopt.mp4|'+SIZE+'|1700000000000'];
  // Round 9384: a place is stored with the time of the activity that produced it, so read the number out of either shape.
  assert.equal(typeof pt7548 === 'number' ? pt7548 : (pt7548 && pt7548.t),9,'and the point now sits under the exact key');

  await setStore({'Exact.mp4':9,['Exact.mp4|'+SIZE+'|1700000010000']:20});
  await pickMany([{name:'Exact.mp4',modified:1700000010000}]);
  const pc=await pos();
  assert.ok(Math.abs(pc-20)<2,'the exact row wins over the legacy one (got '+pc.toFixed(1)+'s)');

  await setStore({'Twin.mp4':9});
  await pickMany([{name:'Twin.mp4',modified:1700000020000},{name:'Twin.mp4',modified:1700000021000}]);
  assert.equal(await name(),'Twin.mp4');
  const pb1=await pos();
  assert.ok(pb1<5,'the first of two same-name files does not adopt (got '+pb1.toFixed(1)+'s)');
  await p.locator('#lpNext').click();await p.waitForTimeout(1500);
  const pb2=await pos();
  assert.ok(pb2<5,'and neither does the second (got '+pb2.toFixed(1)+'s)');
  const sb=await store();
  assert.equal(sb['Twin.mp4'],9,'the ambiguous legacy row is left alone');
  assert.deepEqual(errors,[]);
  console.log('PASS: a legacy name-only row is adopted only when the name is unambiguous, and an exact row wins');
});
