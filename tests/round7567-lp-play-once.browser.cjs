// Round 7567: checking a passage is a different job from drilling it. Play once runs from A to B and stops
// there - no repeat and no pass counted - so a passage can be heard before a drill is set on it.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7567-lp-play-once.browser.cjs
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
  const st=()=>p.evaluate(()=>({paused:document.querySelector('#lpVideo').paused,
    t:Math.round(document.querySelector('#lpVideo').currentTime*10)/10,
    disabled:document.querySelector('#lpPlayOnce7567').disabled,
    pressed:document.querySelector('#lpPlayOnce7567').getAttribute('aria-pressed'),
    label:document.querySelector('#lpPlayOnce7567').textContent,
    msg:document.querySelector('#lpLoopMsg').textContent}));
  const seek=t=>p.evaluate(n=>{document.querySelector('#lpVideo').currentTime=n;},t);
  await pickAs('A.mp4',1700000000000);
  assert.equal(await p.evaluate(()=>!!document.querySelector('#lpPlayOnce7567')),true,'the loop box has a Play once chip');
  const fresh=await st();
  assert.equal(fresh.label,'Play once','the loop box has a Play once chip');
  assert.equal(fresh.disabled,true,'it is dead until both ends exist');
  await seek(5); await p.waitForTimeout(250);
  await p.evaluate(()=>document.querySelector('#lpSetA').click());
  assert.equal((await st()).disabled,true,'one end is not enough');
  await seek(6); await p.waitForTimeout(250);
  await p.evaluate(()=>document.querySelector('#lpSetB').click()); await p.waitForTimeout(250);
  assert.equal((await st()).disabled,false,'both ends make it live');
  await p.evaluate(()=>document.querySelector('#lpPlayOnce7567').click());
  await p.waitForTimeout(300);
  const running=await st();
  assert.equal(running.paused,false,'it plays when pressed');
  assert.equal(running.pressed,'true','and shows that it is running');
  assert.ok(running.t>=5&&running.t<6.1,'from the loop start, at '+running.t);
  await p.waitForTimeout(1400);
  const stopped=await st();
  assert.equal(stopped.paused,true,'and it stops at the loop end instead of repeating');
  assert.ok(stopped.t>=5.9&&stopped.t<6.4,'at the end of the passage, at '+stopped.t);
  assert.equal(stopped.pressed,'false','the chip is no longer marked as running');
  await p.waitForTimeout(900);
  const later=await st();
  assert.equal(later.paused,true,'and it stays stopped');
  assert.ok(!/Pass/.test(later.msg),'a once run is not a pass of a drill: '+later.msg);
  await p.evaluate(()=>document.querySelector('#lpLoopClear').click()); await p.waitForTimeout(250);
  assert.equal((await st()).disabled,true,'clearing the loop makes Play once dead again');
  assert.deepEqual(errors,[]);
  console.log('PASS: Play once runs the loop from A to B and stops there without counting a pass');
});
