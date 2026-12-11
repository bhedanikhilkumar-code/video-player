// Round 7562: drilling a trouble spot means making the loop smaller and smaller around the same place, or
// widening it again once it is clean. Halve and Double keep the centre where it is, never let an end pass the
// other, never go past the file, and - like the trim chips - leave the ladder, the count and the remembered
// row alone.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7562-lp-loop-size.browser.cjs
const assert=require('node:assert/strict'),run=require('./round445-harness.cjs');
run(async({p,boot,errors,bytes})=>{
  await boot();
  const b64=bytes.toString('base64');
  const pickAs=async(name,modified)=>{
    await p.evaluate(async ({b64,name,modified})=>{
      const bin=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
      const f=new File([bin],name,{type:'video/mp4',lastModified:modified});
      const dt=new DataTransfer(); dt.items.add(f);
      const inp=document.querySelector('#lpFile'); inp.files=dt.files; inp.dispatchEvent(new Event('change',{bubbles:true}));
    },{b64,name,modified});
    await p.waitForFunction(()=>document.querySelector('#lpVideo').readyState>=2);
    await p.waitForTimeout(500);
  };
  const box=()=>p.evaluate(()=>({a:document.querySelector('#lpLoopAT').value,b:document.querySelector('#lpLoopBT').value,
    msg:document.querySelector('#lpLoopMsg').textContent,
    row:JSON.stringify(JSON.parse(localStorage.getItem('vp-lploops.v1')||'{}')),
    halfDisabled:document.querySelector('#lpLoopSizeRow7562 .chip[data-size="half"]').disabled}));
  const click=async s=>{await p.evaluate(x=>document.querySelector(x).click(),'#lpLoopSizeRow7562 .chip[data-size="'+s+'"]'); await p.waitForTimeout(200);};
  const secs=t=>Number(t.split(':')[0])*60+Number(t.split(':')[1]);
  await pickAs('A.mp4',1700000000000);
  assert.equal(await p.evaluate(()=>!!document.querySelector('#lpLoopSizeRow7562')),true,'the loop box has Halve and Double chips');
  assert.equal((await box()).halfDisabled,true,'the size chips are dead until a loop exists');
  await p.evaluate(()=>{document.querySelector('#lpVideo').currentTime=5;}); await p.waitForTimeout(250);
  await p.evaluate(()=>document.querySelector('#lpSetA').click());
  await p.evaluate(()=>{document.querySelector('#lpVideo').currentTime=13;}); await p.waitForTimeout(250);
  await p.evaluate(()=>document.querySelector('#lpSetB').click()); await p.waitForTimeout(250);
  await p.evaluate(()=>document.querySelector('#lpLoopMem7547').click()); await p.waitForTimeout(300);
  const rowBefore=(await box()).row;
  assert.equal((await box()).halfDisabled,false,'the size chips come alive with a loop');
  await click('half');
  const h1=await box();
  assert.equal(h1.a,'0:07','halving an 8 second loop from 0:05-0:13 starts it at 0:07: '+h1.a);
  assert.equal(h1.b,'0:11','and ends it at 0:11: '+h1.b);
  await click('half');
  const h2=await box();
  assert.equal(secs(h2.b)-secs(h2.a),2,'halving again leaves a 2 second loop: '+h2.a+' to '+h2.b);
  assert.match(h2.msg,/2s/,'and the loop line says so: '+h2.msg);
  await click('half'); await click('half');
  const tight=await box();
  assert.match(tight.msg,/· 0\.5s ·/,'two more halves land on the half second floor: '+tight.msg);
  await click('half');
  const floor=await box();
  assert.match(floor.msg,/· 0\.5s ·/,'and a loop cannot be halved below half a second: '+floor.msg);
  await click('double'); await click('double');
  const wide=await box();
  assert.match(wide.msg,/· 2s ·/,'doubling twice brings it back to 2 seconds: '+wide.msg);
  assert.equal(wide.row,rowBefore,'resizing does not rewrite the remembered row');
  for(let i=0;i<8;i++) await click('double');
  const huge=await box();
  const hugeLen=Number((huge.msg.match(/· ([\d.]+)s ·/)||[])[1]||0);
  assert.ok(hugeLen>0&&hugeLen<=35,'doubling never runs past the 35 second file: '+huge.msg);
  assert.deepEqual(errors,[]);
  console.log('PASS: Halve and Double resize the loop around its centre, stop at the floor and the file end, and leave the row alone');
});
