// Round 8621: fifteen toggles in the controls panel explain themselves only in a tooltip, and the tooltip is
// bound only under (hover: hover) and (pointer: fine) - so on a phone the sentence ("Dims the page around the
// video") appears nowhere. Each of those chips now carries its sentence as its own small second line where the
// pointer is a finger or the screen is narrow, read from the same table the desktop tooltip uses.
// Both directions are asserted: the touch row gains the line, and the desktop tooltip still shows the same text,
// so the fix cannot be "stop using the tip table".
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c}) => {
  const cdp = await c.newCDPSession(p);
  const TIP = 'Dims the page around the video';   // the Cinema toggle's sentence
  // the controls panel exists only with a video loaded; a stub embed stands in for the real origin
  await c.route('**youtube-nocookie.com/embed/**', r => r.fulfill({ status: 200, contentType: 'text/html',
    body: '<script>var n=0,t=setInterval(function(){parent.postMessage(JSON.stringify({event:"onReady"}),"*");'
      + 'parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:10,duration:100}}),"*");'
      + 'if(++n>=6)clearInterval(t);},300);</script>' }));
  const loadVideo = async () => {
    await p.locator('#linkInput').fill('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    await p.locator('#loadBtn').click();
    await p.waitForFunction(() => Number(document.getElementById('seek').value) >= 9, null, { timeout: 9000 });
    await p.waitForTimeout(600);
  };
  const tipOf = (id) => p.evaluate(sel => {
    const b = document.getElementById(sel);
    if (!b) return null;
    const cs = getComputedStyle(b, '::after');
    return { attr: b.getAttribute('data-tip8621'), content: (cs.content || '').replace(/^"|"$/g, ''),
      h: Math.round(b.getBoundingClientRect().height), w: Math.round(b.getBoundingClientRect().width) };
  }, id);

  // ---- a finger: the sentence is on the chip itself ----
  await p.setViewportSize({ width: 320, height: 568 });
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await p.reload(); await p.waitForFunction(() => window.__vpMainOk325);
  await loadVideo();
  await p.evaluate(() => { document.querySelectorAll('section.sec-collapsed .sec-toggle').forEach(b => b.click()); });
  await p.waitForTimeout(600);
  const coarse = await p.evaluate(() => ({ hoverNone: matchMedia('(hover: none)').matches, cls: document.documentElement.classList.contains('tipcap8621') }));
  assert.equal(coarse.hoverNone, true, 'the harness reports a touch pointer for this half');
  assert.equal(coarse.cls, true, 'the touch layout is switched on');
  const touchTip = await tipOf('cinemaBtn');
  assert.equal(touchTip.attr, TIP, 'the Cinema chip carries its sentence on the chip (' + JSON.stringify(touchTip) + ')');
  assert.equal(touchTip.content, TIP, 'and the second line renders that sentence');
  assert.ok(touchTip.h > 48, 'the chip grows to hold the second line (' + touchTip.h + 'px tall)');

  // ---- a phone held sideways is wider than the 560px breakpoint and still a finger: the line stays ----
  await p.setViewportSize({ width: 844, height: 390 });
  await p.waitForTimeout(500);
  const wide = await tipOf('cinemaBtn');
  assert.equal(wide.content, TIP, 'a phone in landscape still gets the line (' + JSON.stringify(wide) + ')');
  assert.equal(await p.evaluate(() => document.documentElement.classList.contains('tipcap8621')), true, 'the touch layout stays on when a phone is sideways');

  // ---- a mouse: no second line, and the tooltip still says the same thing ----
  await p.setViewportSize({ width: 1280, height: 900 });
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: false });
  await p.reload(); await p.waitForFunction(() => window.__vpMainOk325);
  await loadVideo();
  await p.evaluate(() => { document.querySelectorAll('section.sec-collapsed .sec-toggle').forEach(b => b.click()); });
  await p.waitForTimeout(600);
  const fine = await p.evaluate(() => ({ hoverFine: matchMedia('(hover: hover) and (pointer: fine)').matches, cls: document.documentElement.classList.contains('tipcap8621') }));
  assert.equal(fine.hoverFine, true, 'the harness reports a mouse for this half');
  assert.equal(fine.cls, false, 'the touch layout is off on a desktop viewport');
  const deskTip = await tipOf('cinemaBtn');
  assert.equal(deskTip.content, 'none', 'no second line on the chip for a mouse');
  await p.locator('#cinemaBtn').hover();
  await p.waitForTimeout(400);
  const shown = await p.evaluate(() => {
    const t = document.querySelector('[role="tooltip"]');
    return t && getComputedStyle(t).visibility !== 'hidden' ? (t.textContent || '').trim() : null;
  });
  assert.equal(shown, TIP, 'the desktop tooltip still shows the same sentence (' + shown + ')');
  console.log('PASS the toggle sentence is on the chip for a finger and in the tooltip for a mouse, from one table');
});
