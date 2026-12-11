const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p}) => {
  await p.setViewportSize({width:390,height:844});
  await p.evaluate(() => { window.__vpCarVideo432 = true; window.dispatchEvent(new Event('scroll')); });
  await p.waitForFunction(() => playerDock.classList.contains('is-mini'));
  await p.waitForTimeout(500);
  await p.locator("#miniSide").scrollIntoViewIfNeeded();
  await p.locator("#miniSide").click();
  await p.waitForFunction(() => document.documentElement.classList.contains('mini-left'));
  for(const [width,height] of [[568,320],[844,390]]) {
    await p.setViewportSize({width,height});
    await p.waitForFunction(() => playerDock.getBoundingClientRect().left < 30);
    await p.evaluate(() => window.toast('Saved to your library'));
    await p.waitForTimeout(420);
    const g = await p.evaluate(() => {
      const t=vpToast.getBoundingClientRect(), d=playerDock.getBoundingClientRect();
      return {left:t.left,right:t.right,top:t.top,bottom:t.bottom,dockRight:d.right};
    });
    if(process.env.VP_CAPTURE) await p.screenshot({path:`/downloads/toast-left-dock-${width}-${process.env.VP_CAPTURE}.png`});
    assert.ok(g.left >= g.dockRight && g.right <= width && g.top >= 0 && g.bottom <= height,
      `At ${width}×${height}, toast must be entirely beside the left dock: ${JSON.stringify(g)}`);
  }
  console.log('PASS rotating with a left dock keeps the toast on screen and clear of the dock');
});
