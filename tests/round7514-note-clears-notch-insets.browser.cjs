const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c}) => {
  const cdp=await c.newCDPSession(p);
  const insets=(i)=>cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:i});
  const read=()=>p.evaluate(()=>{
    const probe=document.createElement('div');
    probe.style.cssText='position:fixed;left:0;top:0;width:0;height:0;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
    document.body.appendChild(probe);
    const cs=getComputedStyle(probe);
    const ins={t:parseFloat(cs.paddingTop)||0,r:parseFloat(cs.paddingRight)||0,b:parseFloat(cs.paddingBottom)||0,l:parseFloat(cs.paddingLeft)||0};
    probe.remove();
    const n=document.getElementById('vpToast'); const r=n.getBoundingClientRect();
    const hit=(el)=>{if(!el) return 'none';const b=el.getBoundingClientRect();const e=document.elementFromPoint(Math.min(Math.max(b.left+b.width/2,1),innerWidth-1),Math.min(Math.max(b.top+b.height/2,1),innerHeight-1));return e?(e.id||e.className||e.tagName):'null';};
    return {ins,vw:innerWidth,vh:innerHeight,left:Math.round(r.left),right:Math.round(r.right),top:Math.round(r.top),bottom:Math.round(r.bottom),
      close:hit(document.getElementById('vpToastClose')),undo:hit(n.querySelector('.vp-undo'))};
  });
  const show=()=>p.evaluate(()=>window.vpToastUndo(window.T('Saved to your library'),()=>{}));
  await p.setViewportSize({width:844,height:390});
  await insets({top:0,bottom:21,left:44,right:44});
  await p.evaluate(()=>localStorage.setItem('vp-mini-size.v1','std'));
  await p.reload();
  await p.evaluate(()=>{window.__vpCarVideo432=true;dispatchEvent(new Event('scroll'));});
  await p.waitForFunction(()=>playerDock.classList.contains('is-mini'));
  await p.waitForTimeout(500);
  await show();
  await p.waitForTimeout(900);
  const right=await read();
  assert.ok(right.left>=right.ins.l, `with the dock on the right, the note clears the left notch strip (left ${right.left}, inset ${right.ins.l})`);
  assert.ok(right.right<=right.vw-right.ins.r, `the note stays inside the right notch strip (right ${right.right} of ${right.vw-right.ins.r})`);
  assert.ok(right.bottom<=right.vh-right.ins.b, `the note clears the home indicator (bottom ${right.bottom} of ${right.vh-right.ins.b})`);
  assert.equal(right.close,'vpToastClose','the note\'s close button stays reachable');
  assert.ok(/vp-undo/.test(right.undo), `the note\'s Undo stays reachable (${right.undo})`);

  // the same phone with the dock moved to the left keeps the note clear of the right strip
  await p.evaluate(()=>document.getElementById('miniSide').click());
  await p.waitForTimeout(600);
  await show();
  await p.waitForTimeout(900);
  const left=await read();
  assert.ok(left.right<=left.vw-left.ins.r, `with the dock on the left, the note clears the right notch strip (right ${left.right} of ${left.vw-left.ins.r})`);
  assert.ok(left.left>=left.ins.l, `the note stays inside the left notch strip (left ${left.left}, inset ${left.ins.l})`);

  // no insets, dock back on the right: the note keeps its usual place at the left edge
  await insets({top:0,bottom:0,left:0,right:0});
  await p.evaluate(()=>document.getElementById('miniSide').click());
  await p.waitForTimeout(600);
  await show();
  await p.waitForTimeout(900);
  const plain=await read();
  assert.ok(Math.abs(plain.left-12)<=2, `without insets the note sits at the usual 12px edge (left ${plain.left})`);
  console.log('PASS the note clears the notch strip on both sides of a notched phone and keeps its usual place without insets');
});
