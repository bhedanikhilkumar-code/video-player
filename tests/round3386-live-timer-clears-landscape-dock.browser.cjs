const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c}) => {
  const cdp = await c.newCDPSession(p);
  await p.setViewportSize({width:390,height:844});
  await p.evaluate(() => { window.__vpCarVideo432 = true; window.dispatchEvent(new Event('scroll')); });
  await p.waitForFunction(() => playerDock.classList.contains('is-mini'));
  await p.evaluate(() => [...document.querySelectorAll('#sleepChips button')].find(e => /60/.test(e.textContent)).click());
  await p.waitForFunction(() => document.querySelector('#sleepPill.show:not([inert])'));
  for (const side of ['right','left']) {
    if (side === 'left') await p.locator('#miniSide').click();
    await p.setViewportSize({width:568,height:320});
    await p.waitForTimeout(400);
    await p.evaluate(() => window.toast('Sleep timer set',5000));
    await p.waitForTimeout(460);
    const g = await p.evaluate(() => {
      const pill = sleepPill.getBoundingClientRect(), dock = playerDock.getBoundingClientRect(), toast = vpToast.getBoundingClientRect();
      const b = sleepPillPlus.getBoundingClientRect(), x = b.x + b.width / 2, y = b.y + b.height / 2;
      const disjoint = (a,b) => a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom;
      return {clear:disjoint(pill,dock), noteClear:disjoint(pill,toast), hit:document.elementFromPoint(x,y)?.id, x,y, pill:[pill.left,pill.right,pill.top,pill.bottom], dock:[dock.left,dock.right]};
    });
    if(process.env.VP_CAPTURE) await p.screenshot({path:`/downloads/timer-${side}-568-${process.env.VP_CAPTURE}.png`});
    assert.ok(g.clear && g.noteClear && g.hit === 'sleepPillPlus', `${side} dock: ${JSON.stringify(g)}`);
    const seconds = () => p.evaluate(() => {const match = sleepPillGo.textContent.match(/\d+(?::\d\d){1,2}/); if (!match) return 0; return match[0].split(':').reduce((total,part)=>total*60+Number(part),0); });
    const before = await seconds();
    assert.ok(before > 3000, `running timer: ${before}s`);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:g.x,y:g.y}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await p.waitForFunction(before => { const m = sleepPillGo.textContent.match(/\d+(?::\d\d){1,2}/); return m && m[0].split(':').reduce((total,part)=>total*60+Number(part),0) >= before+540; }, before);
  }
  console.log('PASS the live timer clears either dock and remains touchable on a short landscape phone');
});
