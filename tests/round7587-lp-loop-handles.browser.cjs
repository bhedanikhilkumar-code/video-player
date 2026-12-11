// Round 7587: two handles on the seek bar sit at A and B and drag the loop ends, writing them through the
// same commit path the shift-drag selection uses. They clamp to the half-second gap and the file end, take
// arrow keys so they are not a pointer-only route, and the band between them is painted from the real loop,
// so it stays honest after a trim.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7587-lp-loop-handles.browser.cjs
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
  // the band is painted from the real loop, so its edges measure A and B without asking the handles
  const ends=()=>p.evaluate(()=>{
    const m=document.querySelector('#lpLoopMsg').textContent;
    const bar=document.querySelector('#lpSeekBar'), wrap=document.querySelector('#lpSeekWrap');
    const band=document.querySelector('#lpLoopBand7587'), v=document.querySelector('#lpVideo');
    const f=s=>{const x=new RegExp(s+'\\s+(\\d+):(\\d+(?:\\.\\d+)?)').exec(m);return x?(+x[1])*60+(+x[2]):null;};
    if(!band||band.hidden)return {a:f('A'),b:f('B'),msg:m,band:false};
    const br=bar.getBoundingClientRect(), wr=wrap.getBoundingClientRect(), bd=band.getBoundingClientRect();
    const dur=v.duration||0, left0=br.left-wr.left, w=br.width;
    return {a:((bd.left-wr.left-left0)/w)*dur, b:((bd.right-wr.left-left0)/w)*dur, msg:m, band:true};});
  const box=()=>p.evaluate(()=>{
    const bar=document.querySelector('#lpSeekBar'), wrap=document.querySelector('#lpSeekWrap');
    const band=document.querySelector('#lpLoopBand7587'), ha=document.querySelector('#lpLoopAHandle7587'), hb=document.querySelector('#lpLoopBHandle7587');
    if(!band||!ha||!hb)return {missing:true};
    const br=bar.getBoundingClientRect(), wr=wrap.getBoundingClientRect();
    const rel=el=>{const r=el.getBoundingClientRect();return {left:r.left-wr.left,width:r.width,center:r.left-wr.left+r.width/2};};
    return {missing:false,barLeft:br.left-wr.left,barWidth:br.width,dur:document.querySelector('#lpVideo').duration,
      bandHidden:band.hidden,bandRel:rel(band),aHidden:ha.hidden,bHidden:hb.hidden,aRel:rel(ha),bRel:rel(hb),
      aText:ha.getAttribute('aria-valuetext'),bText:hb.getAttribute('aria-valuetext')};});
  const drag=async(id,toSec)=>{
    await p.evaluate(({id,toSec})=>{
      const bar=document.querySelector('#lpSeekBar'), h=document.querySelector(id), v=document.querySelector('#lpVideo');
      const br=bar.getBoundingClientRect(), x=br.left+(toSec/(v.duration||1))*br.width, y=br.top+br.height/2;
      const ev=n=>new PointerEvent(n,{bubbles:true,cancelable:true,clientX:x,clientY:y,button:0,pointerId:1});
      h.dispatchEvent(ev('pointerdown')); h.dispatchEvent(ev('pointermove')); h.dispatchEvent(ev('pointerup'));
    },{id,toSec});
    await p.waitForTimeout(350);
  };

  const b0=await box();
  assert.ok(!b0.missing,'the loop has handles on the bar');
  assert.equal(b0.aHidden,false,'the start handle is shown for a loop');
  assert.equal(b0.bHidden,false,'and the end handle');
  assert.equal(b0.bandHidden,false,'and the band between them');
  const e0=await ends();
  assert.ok(Math.abs(b0.aRel.center-(b0.barLeft+(e0.a/b0.dur)*b0.barWidth))<2.5,'the start handle sits on A: '+b0.aRel.center.toFixed(1));
  assert.ok(Math.abs(b0.bRel.center-(b0.barLeft+(e0.b/b0.dur)*b0.barWidth))<2.5,'the end handle sits on B: '+b0.bRel.center.toFixed(1));
  assert.ok(Math.abs(b0.bandRel.width-((e0.b-e0.a)/b0.dur)*b0.barWidth)<2.5,'and the band spans the loop: '+b0.bandRel.width.toFixed(1));

  await drag('#lpLoopAHandle7587',3);
  const e1=await ends();
  assert.ok(Math.abs(e1.a-3)<0.2,'dragging the start handle moves A: '+e1.a);
  assert.ok(Math.abs(e1.b-14)<0.2,'and leaves B alone: '+e1.b);
  const b1=await box();
  assert.ok(Math.abs(b1.aRel.center-(b1.barLeft+(e1.a/b1.dur)*b1.barWidth))<2.5,'the handle follows A: '+b1.aRel.center.toFixed(1));
  assert.ok(Math.abs(b1.bandRel.width-((e1.b-e1.a)/b1.dur)*b1.barWidth)<2.5,'and the band follows too: '+b1.bandRel.width.toFixed(1));

  await drag('#lpLoopAHandle7587',20);
  const e2=await ends();
  assert.ok(Math.abs(e2.a-(e2.b-0.5))<0.2,'the start handle stops half a second short of B: '+e2.a+' vs B '+e2.b);

  await drag('#lpLoopBHandle7587',999);
  const e3=await ends();
  assert.ok(e3.b>34.6&&e3.b<=35.01,'the end handle stops at the end of the file: '+e3.b);

  await p.evaluate(()=>document.querySelector('#lpLoopAHandle7587').focus());
  await p.keyboard.press('ArrowRight'); await p.waitForTimeout(300);
  const e4=await ends();
  assert.ok(Math.abs(e4.a-e3.a-0.25)<0.1,'an arrow key moves the focused handle a quarter second: '+(e4.a-e3.a).toFixed(2));
  await p.keyboard.down('Shift'); await p.keyboard.press('ArrowRight'); await p.keyboard.up('Shift'); await p.waitForTimeout(300);
  const e5=await ends();
  assert.ok(Math.abs(e5.a-e4.a-1)<0.15,'and Shift makes it a whole second: '+(e5.a-e4.a).toFixed(2));

  const before=await box(); const beforeEnds=await ends();
  await p.evaluate(()=>document.querySelector('#lpTrimRow7558 .chip[data-trim="b-"]').click());
  await p.waitForTimeout(350);
  const after=await box(); const afterEnds=await ends();
  assert.ok(Math.abs((beforeEnds.b-afterEnds.b)-0.25)<0.1,'a trim moves B: '+beforeEnds.b+' -> '+afterEnds.b);
  assert.ok(Math.abs(after.bandRel.width-((afterEnds.b-afterEnds.a)/after.dur)*after.barWidth)<2.5,'and the band is repainted to the real loop, not the old one: '+after.bandRel.width.toFixed(1));
  assert.ok(after.bRel.center<before.bRel.center-1,'and the end handle moves with it: '+before.bRel.center.toFixed(1)+' -> '+after.bRel.center.toFixed(1));

  await p.evaluate(()=>document.querySelector('#lpLoopClear').click());
  await p.waitForTimeout(400);
  const cleared=await box();
  assert.equal(cleared.aHidden,true,'a cleared loop hides the handles');
  assert.equal(cleared.bandHidden,true,'and the band');
  assert.deepEqual(errors,[],'no page errors while the handles work');
  console.log('PASS: the loop handles drag A and B with clamping, take arrow keys, and the band stays honest after a trim');
});
