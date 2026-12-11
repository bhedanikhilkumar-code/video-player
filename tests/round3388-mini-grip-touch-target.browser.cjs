const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c}) => {
  const cdp = await c.newCDPSession(p);
  await p.setViewportSize({width:390,height:844});
  await p.evaluate(() => { window.__vpCarVideo432=true; window.dispatchEvent(new Event('scroll')); });
  await p.waitForFunction(() => playerDock.classList.contains('is-mini'));
  await p.addStyleTag({content:'#playerDock.is-mini{animation:none!important}'});
  const grip = p.locator('#miniGrip302');
  await grip.scrollIntoViewIfNeeded();
  const at = await grip.evaluate(e => {
    const r=e.getBoundingClientRect(), x=r.x+r.width/2, y=r.y+r.height/2;
    return {x,y,hit:document.elementFromPoint(x,y)?.id};
  });
  if (process.env.VP_CAPTURE) await p.screenshot({path:`/downloads/mini-grip-390-${process.env.VP_CAPTURE}.png`});
  assert.equal(at.hit,'miniGrip302','the progress strip must not take a touch at the center of the grip');
  const start = await p.locator('#playerDock').boundingBox();
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:at.x,y:at.y}]});
  try {
    for (const dy of [50,110]) await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:at.x,y:at.y-dy}]});
    await p.waitForFunction(startY => playerDock.getBoundingClientRect().y < startY - 70, start.y);
  } finally { await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]}); }
  const progress = await p.locator('#miniBar').evaluate(e => {
    const r=e.getBoundingClientRect(); return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('#miniBar')?.id;
  });
  assert.equal(progress,'miniBar','the progress line still owns its actual position');
  console.log('PASS the progress strip and the grip take their own touches on a 390px phone');
});
