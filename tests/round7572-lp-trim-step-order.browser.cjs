// Round 7572: the trim step switch is a switch on the trim chips, so it sits directly under them. It was
// inserted before the trim row and "Trim step:" read as a control of its own, above the chips it changes.
// The chip in force also carries the app's own active mark, so the coarse step is visible, not just pressed.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7572-lp-trim-step-order.browser.cjs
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
  await p.waitForTimeout(400);
  const where=await p.evaluate(()=>{
    const step=document.querySelector('#lpTrimStepRow7569'), trim=document.querySelector('#lpTrimRow7558');
    if(!step||!trim)return {step:!!step,trim:!!trim};
    const rows=[...document.querySelectorAll('#lpLoopBox .row')];
    return {step:true,trim:true,prev:(step.previousElementSibling||{}).id||null,
      stepAt:rows.indexOf(step),trimAt:rows.indexOf(trim)};
  });
  assert.ok(where.step,'the step switch is there');
  assert.equal(where.prev,'lpTrimRow7558','the step switch sits directly under the trim chips, not above them: under '+where.prev);
  assert.ok(where.stepAt>where.trimAt,'and after them in the box: '+where.trimAt+' -> '+where.stepAt);
  const marks=()=>p.evaluate(()=>({
    coarseOn:document.querySelector('#lpTrimStepCoarse7569').classList.contains('active'),
    fineOn:document.querySelector('#lpTrimStepFine7569').classList.contains('active'),
    coarsePressed:document.querySelector('#lpTrimStepCoarse7569').getAttribute('aria-pressed')}));
  const m0=await marks();
  assert.equal(m0.fineOn,true,'fine is the step in force to begin with');
  assert.equal(m0.coarseOn,false,'and coarse is not');
  const len=()=>p.evaluate(()=>{const m=/·\s*([\d.]+)s/.exec(document.querySelector('#lpLoopMsg').textContent);return m?+m[1]:null;});
  const l0=await len();
  await p.evaluate(()=>document.querySelector('#lpTrimStepCoarse7569').click());
  await p.waitForTimeout(250);
  const m1=await marks();
  assert.equal(m1.coarseOn,true,'the coarse chip carries the active mark once it is chosen');
  assert.equal(m1.fineOn,false,'and fine loses it');
  assert.equal(m1.coarsePressed,'true','and says so to a screen reader: '+m1.coarsePressed);
  await p.evaluate(()=>document.querySelector('#lpTrimRow7558 .chip[data-trim="a+"]').click());
  await p.waitForTimeout(250);
  const l1=await len();
  assert.ok(Math.abs((l0-l1)-1)<=0.11,'and a press moves a whole second: '+(l0-l1).toFixed(2));
  console.log('PASS: the trim step switch sits directly under the trim chips, shows which step is in force, and still switches it');
});
