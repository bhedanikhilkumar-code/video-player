const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c}) => {
  const box=()=>p.evaluate(()=>{
    const n=document.getElementById('vpToast'); const r=n.getBoundingClientRect();
    const txt=n.querySelector('.vp-toast-text3391'); const tr=txt.getBoundingClientRect(); const cs=getComputedStyle(txt);
    const hit=(el)=>{if(!el) return 'none';const b=el.getBoundingClientRect();const e=document.elementFromPoint(Math.min(Math.max(b.left+b.width/2,1),innerWidth-1),Math.min(Math.max(b.top+b.height/2,1),innerHeight-1));return e?(e.id||e.className||e.tagName):'null';};
    return {top:Math.round(r.top),bottom:Math.round(r.bottom),left:Math.round(r.left),right:Math.round(r.right),h:Math.round(r.height),vh:innerHeight,vw:innerWidth,
      text:[Math.round(tr.top),Math.round(tr.bottom),Math.round(tr.height)],clamp:cs.webkitLineClamp,disp:cs.display,
      close:hit(document.getElementById('vpToastClose')),undo:hit(n.querySelector('.vp-undo')),
      startsWith:n.querySelector('.vp-toast-text3391').textContent.slice(0,14)};
  });
  const show=(reps)=>p.evaluate((reps)=>window.vpToastUndo(window.T('Saved to your library').repeat(reps),()=>{}),reps);
  await p.setViewportSize({width:320,height:568});
  await p.evaluate(()=>localStorage.setItem('vp-mini-size.v1','std'));
  await p.reload();
  await p.evaluate(()=>{window.__vpCarVideo432=true;dispatchEvent(new Event('scroll'));});
  await p.waitForFunction(()=>playerDock.classList.contains('is-mini'));
  await p.waitForTimeout(500);
  await show(8);
  await p.waitForTimeout(1300);
  const long320=await box();
  assert.ok(long320.top>=0, `a long note stays inside a 320x568 phone (top ${long320.top})`);
  assert.ok(long320.bottom<=long320.vh, `a long note stays above the bottom edge (bottom ${long320.bottom} of ${long320.vh})`);
  assert.ok(long320.clamp!=='none', `the message is clamped to the lines that fit (clamp ${long320.clamp})`);
  assert.equal(long320.close,'vpToastClose','the note\'s close button stays reachable');
  assert.ok(/vp-undo/.test(long320.undo), `the note\'s Undo stays reachable (${long320.undo})`);
  assert.ok(long320.startsWith.startsWith('Saved to your'), `the message still starts at its beginning (${long320.startsWith})`);

  // a short note on the same phone is not clamped at all
  await show(1);
  await p.waitForTimeout(1200);
  const short320=await box();
  assert.equal(short320.clamp,'none', `a short note is left alone (clamp ${short320.clamp})`);
  assert.ok(short320.top>=0 && short320.bottom<=short320.vh, `a short note fits (${short320.top}..${short320.bottom} of ${short320.vh})`);

  // on a taller phone the same long note fits and is not clamped
  await p.setViewportSize({width:390,height:844});
  await p.waitForTimeout(500);
  await show(8);
  await p.waitForTimeout(1300);
  const long390=await box();
  assert.equal(long390.clamp,'none', `on a 390x844 phone the long note needs no clamp (clamp ${long390.clamp})`);
  assert.ok(long390.top>=0 && long390.bottom<=long390.vh, `the long note fits on a taller phone (${long390.top}..${long390.bottom} of ${long390.vh})`);
  console.log('PASS a long note stays inside a small phone by clamping its message, and short notes are untouched');
});
