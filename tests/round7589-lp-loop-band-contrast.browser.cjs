// Round 7589: the loop band was a flat amber wash, which over the played (teal) part of the bar read as a
// slightly green stretch of the fill instead of as the loop. It is striped now and marked along the top and
// bottom as well as at its two ends, so the one place the loop is visible at a glance reads at a glance - and
// it still spans exactly the loop, not an older one.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7589-lp-loop-band-contrast.browser.cjs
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
  const look=()=>p.evaluate(()=>{
    const band=document.querySelector('#lpLoopBand7587');
    if(!band)return null;
    const cs=getComputedStyle(band);
    const bar=document.querySelector('#lpSeekBar'), wrap=document.querySelector('#lpSeekWrap'), v=document.querySelector('#lpVideo');
    const br=bar.getBoundingClientRect(), wr=wrap.getBoundingClientRect(), bd=band.getBoundingClientRect();
    const dur=v.duration||0, left0=br.left-wr.left, w=br.width;
    return {hidden:band.hidden,image:cs.backgroundImage,border:cs.borderLeftWidth,color:cs.borderLeftColor,
      shadow:cs.boxShadow, a:((bd.left-wr.left-left0)/w)*dur, b:((bd.right-wr.left-left0)/w)*dur};
  });
  const l=await look();
  assert.ok(l,'the loop band is on the bar');
  assert.equal(l.hidden,false,'and shown for a loop');
  assert.match(l.image,/repeating-linear-gradient/,'the band is striped so it reads over the played fill too: '+l.image);
  assert.equal(l.border,'2px','with a marked edge: '+l.border);
  assert.equal(l.color,'rgb(255, 181, 36)','in the loop accent colour: '+l.color);
  assert.match(l.shadow,/inset/,'and marked along the top and bottom as well: '+l.shadow);
  assert.ok(Math.abs(l.a-7)<0.25&&Math.abs(l.b-14)<0.25,'and it still spans exactly the loop: '+l.a.toFixed(2)+' to '+l.b.toFixed(2));
  await p.evaluate(()=>document.querySelector('#lpTrimRow7558 .chip[data-trim="b-"]').click());
  await p.waitForTimeout(350);
  const l2=await look();
  assert.ok(Math.abs(l2.b-13.75)<0.25,'a trim moves the band with the loop: '+l2.b.toFixed(2));
  assert.deepEqual(errors,[],'no page errors');
  console.log('PASS: the loop band is striped and edged so it reads at a glance, and it still spans the real loop');
});
