// Round 7569: the trim chips move a quarter second a press, which frames a note but is slow for cutting a
// long passage down. A step switch beside them makes the same chips move a whole second, the active chip
// says which step is in force, and the hold-to-repeat moves by that same step.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7569-lp-trim-step.browser.cjs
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
  await p.waitForTimeout(300);
  await seek(12); await p.waitForTimeout(300); await p.evaluate(()=>document.querySelector('#lpSetB').click());
  await p.waitForTimeout(400);
  // the loop line prints the passage length to a tenth, which is what the trim actually changes
  const len=()=>p.evaluate(()=>{const m=/·\s*([\d.]+)s/.exec(document.querySelector('#lpLoopMsg').textContent);return m?+m[1]:null;});
  const trim=d=>p.evaluate(s=>document.querySelector('#lpTrimRow7558 .chip[data-trim="'+s+'"]').click(),d);
  const stepChip=which=>p.evaluate(w=>{
    const c=document.querySelector('#lpTrimStepRow7569 .chip[data-trimstep="'+w+'"]');
    return c?{pressed:c.getAttribute('aria-pressed'),text:c.textContent.trim(),disabled:!!c.disabled}:null;
  },which);
  const clickStep=which=>p.evaluate(w=>{const c=document.querySelector('#lpTrimStepRow7569 .chip[data-trimstep="'+w+'"]');if(c)c.click();},which);
  const near=(a,b,tol)=>Math.abs(a-b)<=tol;

  assert.ok(await p.$('#lpTrimStepRow7569'),'the trim chips have a step switch beside them');
  const fine0=await stepChip('fine'), coarse0=await stepChip('coarse');
  assert.ok(fine0&&coarse0,'both steps are offered');
  assert.equal(fine0.pressed,'true','fine is the step in force to begin with: '+fine0.pressed);
  assert.equal(coarse0.pressed,'false','and the coarse chip says it is not in force: '+coarse0.pressed);
  assert.match(coarse0.text,/1/,'the coarse chip shows its step: '+coarse0.text);

  const l0=await len();
  assert.ok(near(l0,7,0.11),'the loop is seven seconds before any trim: '+l0);
  await trim('a+'); await p.waitForTimeout(250);
  const l1=await len();
  assert.ok(near(l0-l1,0.25,0.11),'a fine press shortens the passage by a quarter second: '+(l0-l1).toFixed(2));

  await clickStep('coarse'); await p.waitForTimeout(250);
  const fine1=await stepChip('fine'), coarse1=await stepChip('coarse');
  assert.equal(coarse1.pressed,'true','the coarse chip is the one in force after the switch: '+coarse1.pressed);
  assert.equal(fine1.pressed,'false','and fine is not: '+fine1.pressed);

  await trim('a+'); await p.waitForTimeout(250);
  const l2=await len();
  assert.ok(near(l1-l2,1,0.11),'a coarse press shortens it by a whole second: '+(l1-l2).toFixed(2));
  await trim('a-'); await p.waitForTimeout(250);
  const l3=await len();
  assert.ok(near(l3-l2,1,0.11),'and puts a whole second back: '+(l3-l2).toFixed(2));

  await p.evaluate(()=>{const c=document.querySelector('#lpTrimRow7558 .chip[data-trim="a+"]');c.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0}));});
  await p.waitForTimeout(700);
  await p.evaluate(()=>{const c=document.querySelector('#lpTrimRow7558 .chip[data-trim="a+"]');c.dispatchEvent(new PointerEvent('pointerup',{bubbles:true}));});
  await p.waitForTimeout(250);
  const l4=await len();
  const moved=l3-l4;
  assert.ok(moved>=1.9,'holding the chip repeats the coarse step: '+moved.toFixed(2));
  assert.ok(near(moved,Math.round(moved),0.11),'and it moves in whole seconds, not quarters: '+moved.toFixed(2));

  await clickStep('fine'); await p.waitForTimeout(250);
  const fine2=await stepChip('fine');
  assert.equal(fine2.pressed,'true','fine takes over again: '+fine2.pressed);
  const l5=await len();
  await trim('a+'); await p.waitForTimeout(250);
  const l6=await len();
  assert.ok(near(l5-l6,0.25,0.11),'and the chips are back to a quarter second: '+(l5-l6).toFixed(2));
  console.log('PASS: the trim step switches between a quarter second and a whole second, and the active chip says which');
});
