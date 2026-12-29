const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c}) => {
  const session = await c.newCDPSession(p);
  const setTopInset = top => session.send('Emulation.setSafeAreaInsetsOverride', {insets:{top,bottom:0,left:0,right:0}});
  await p.setViewportSize({width:844,height:390});
  await setTopInset(0);
  await p.evaluate(() => { window.__vpCarVideo432=true; window.dispatchEvent(new Event('scroll')); });
  await p.waitForFunction(() => playerDock.classList.contains('is-mini'));
  await p.addStyleTag({content:'#playerDock.is-mini{animation:none!important}'});
  await p.evaluate(()=>window.scrollTo(0,500));
  await p.waitForTimeout(500);
  const dragToTop = async expected => {
    const grip = p.locator('#miniGrip302');
    await grip.scrollIntoViewIfNeeded();
    const b = await grip.boundingBox(), x = b.x+b.width/2, y = b.y+b.height/2;
    assert.equal(await p.evaluate(([x,y])=>document.elementFromPoint(x,y)?.id,[x,y]), 'miniGrip302');
    await p.mouse.move(x,y);
    await p.mouse.down();
    try {
      await p.mouse.move(x,2,{steps:3});
      const top = await p.evaluate(() => playerDock.getBoundingClientRect().top);
      assert.ok(Math.abs(top-expected)<1, `dock in drag should clear the new safe area: top ${top}, expected ${expected}`);
    } finally { await p.mouse.up(); }
  };
  await dragToTop(8);
  await p.setViewportSize({width:568,height:320});
  await setTopInset(24);
  await p.waitForFunction(() => {
    const e=document.createElement('div'); e.style.height='env(safe-area-inset-top)'; document.body.append(e);
    const h=e.offsetHeight; e.remove(); return h===24;
  });
  await dragToTop(32);
  console.log('PASS a later dock drag uses the safe area after the viewport and insets change');
});
