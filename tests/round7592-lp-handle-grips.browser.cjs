// Round 7592: the two loop handles were identical, so at a glance neither said which end it was. The start
// handle carries one grip line and the end handle two, a shape that reads at any size where a letter inside a
// 16px handle would not. This is a look change only: dragging and the arrow keys behave exactly as before.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7592-lp-handle-grips.browser.cjs
const assert=require('node:assert/strict'),run=require('./round445-harness.cjs');
run(async({p,boot,bytes,errors})=>{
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
  await seek(7); await p.waitForTimeout(300); await p.evaluate(()=>document.querySelector('#lpSetA').click());
  await seek(14); await p.waitForTimeout(300); await p.evaluate(()=>document.querySelector('#lpSetB').click());
  await p.waitForTimeout(400);
  const grips=()=>p.evaluate(()=>{
    const g=el=>{const s=getComputedStyle(el,'::after');return {left:s.left,width:s.width,shadow:s.boxShadow,content:s.content};};
    const a=document.querySelector('#lpLoopAHandle7587'), b=document.querySelector('#lpLoopBHandle7587');
    if(!a||!b)return null;
    return {a:g(a),b:g(b),aHidden:a.hidden,bHidden:b.hidden};
  });
  const g=await grips();
  assert.ok(g,'both handles are on the bar');
  assert.equal(g.aHidden,false,'the start handle is shown');
  assert.equal(g.bHidden,false,'and the end handle');
  assert.notEqual(g.a.left,g.b.left,'the two grips do not sit in the same place: '+g.a.left+' vs '+g.b.left);
  assert.equal(g.a.shadow,'none','the start handle carries a single grip line: '+g.a.shadow);
  assert.match(g.b.shadow,/rgb/,'and the end handle a second line beside it: '+g.b.shadow);
  assert.equal(g.a.width,'2px','the grip line is the same weight on both: '+g.a.width+' vs '+g.b.width);
  assert.equal(g.b.width,'2px','and on the second: '+g.b.width);

  // look change only: the drag still moves A and leaves B alone
  const ends=()=>p.evaluate(()=>{
    const m=document.querySelector('#lpLoopMsg').textContent;
    const f=s=>{const x=new RegExp(s+'\\s+(\\d+):(\\d+(?:\\.\\d+)?)').exec(m);return x?(+x[1])*60+(+x[2]):null;};
    return {a:f('A'),b:f('B')};});
  await p.evaluate(()=>{
    const bar=document.querySelector('#lpSeekBar'), h=document.querySelector('#lpLoopAHandle7587'), v=document.querySelector('#lpVideo');
    const br=bar.getBoundingClientRect(), x=br.left+(9/(v.duration||1))*br.width, y=br.top+br.height/2;
    const ev=n=>new PointerEvent(n,{bubbles:true,cancelable:true,clientX:x,clientY:y,button:0,pointerId:1});
    h.dispatchEvent(ev('pointerdown')); h.dispatchEvent(ev('pointermove')); h.dispatchEvent(ev('pointerup'));
  });
  await p.waitForTimeout(350);
  const e1=await ends();
  assert.equal(e1.a,9,'dragging the start handle still moves A: '+e1.a);
  assert.equal(e1.b,14,'and still leaves B alone: '+e1.b);
  await p.evaluate(()=>document.querySelector('#lpLoopBHandle7587').focus());
  await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(300);
  const now=await p.evaluate(()=>Number(document.querySelector('#lpLoopBHandle7587').getAttribute('aria-valuenow')));
  assert.ok(Math.abs(now-13.75)<0.15,'and the arrow keys still move the end handle a quarter second: '+now);
  assert.deepEqual(errors,[],'no page errors');
  console.log('PASS: the start handle carries one grip line and the end handle two, and drag and keys are unchanged');
});
