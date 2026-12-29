// Round 7607: a dialog stays whole when the phone turns.
// The ask card (names, backup codes, renames) and the mini sleep sheet were never rotated in a test. A dialog half
// off a 320-high landscape screen, or behind something, is the failure this locks out: the card has to be fully
// inside the viewport and in front at every size, the text already typed has to survive, and the sheet has to stay
// open when the phone turns while a timer is running.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c}) => {
  const cdp = await c.newCDPSession(p);
  const ask = () => p.evaluate(() => {
    const d = document.getElementById('vpAskBg');
    const card = d && d.querySelector('.vp-ask-card');
    const r = card ? card.getBoundingClientRect() : null;
    const top = r ? document.elementFromPoint(Math.round(r.x + r.width / 2), Math.round(r.y + Math.min(30, r.height / 2))) : null;
    const i = d && d.querySelector('.vp-ask-in');
    return { open: !!d, value: i ? i.value : null, focused: i ? document.activeElement === i : null,
      inside: r ? (r.top >= -1 && r.left >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1) : null,
      inFront: top ? !!top.closest('#vpAskBg') : null, w: r ? Math.round(r.width) : 0, h: r ? Math.round(r.height) : 0 };
  });
  const sheet = () => p.evaluate(() => {
    const d = document.getElementById('miniSleepSheet3390');
    const r = d.getBoundingClientRect();
    const top = document.elementFromPoint(Math.round(r.x + r.width / 2), Math.round(r.y + Math.min(30, r.height / 2)));
    return { open: d.open, inside: r.top >= -1 && r.left >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1,
      inFront: top ? !!top.closest('#miniSleepSheet3390') : null, w: Math.round(r.width), h: Math.round(r.height) };
  });

  await p.setViewportSize({ width: 390, height: 844 });
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325);

  // The ask card, typed into, through four sizes.
  await p.evaluate(() => { window.vpAsk('Name this look', '', {}); });
  await p.waitForTimeout(500);
  await p.evaluate(() => { const i = document.querySelector('#vpAskBg .vp-ask-in'); i.focus(); i.value = 'Evening set'; i.dispatchEvent(new Event('input', { bubbles: true })); });
  for (const [w, h] of [[390, 844], [568, 320], [844, 390], [320, 568]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(700);
    const a = await ask();
    assert.equal(a.open, true, `the ask card is still open at ${w}x${h}`);
    assert.equal(a.inside, true, `and fully inside the viewport at ${w}x${h} (${a.w}x${a.h})`);
    assert.equal(a.inFront, true, `and in front at ${w}x${h}`);
    assert.equal(a.value, 'Evening set', `with the text already typed at ${w}x${h} (${JSON.stringify(a.value)})`);
    assert.equal(a.focused, true, `and the field still focused at ${w}x${h}`);
  }
  await p.keyboard.press('Escape');
  await p.waitForTimeout(400);

  // The mini sleep sheet: a running timer and the dock at its large size, which is when it exists at all.
  await p.setViewportSize({ width: 568, height: 320 });
  await p.evaluate(() => {
    localStorage.setItem('vp-sleep-end.v1', String(Date.now() + 600000));
    localStorage.setItem('vp-mini-size.v1', 'lg');
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.evaluate(() => { window.__vpCarVideo432 = true; dispatchEvent(new Event('scroll')); });
  await p.waitForFunction(() => playerDock.classList.contains('is-mini'), null, { timeout: 8000 });
  await p.waitForTimeout(700);
  await p.evaluate(() => document.getElementById('miniSleepBtn304').click());
  await p.waitForTimeout(600);
  const short = await sheet();
  assert.equal(short.open, true, 'the sleep sheet opens on a short landscape screen');
  assert.equal(short.inside, true, `and is fully inside it (${short.w}x${short.h})`);
  assert.equal(short.inFront, true, 'and in front');

  await p.setViewportSize({ width: 844, height: 390 });
  await p.waitForTimeout(800);
  const turned = await sheet();
  assert.equal(turned.open, true, 'it stays open when the phone turns');
  assert.equal(turned.inside, true, `and is still fully inside (${turned.w}x${turned.h})`);
  assert.equal(turned.inFront, true, 'and still in front');

  console.log('PASS the ask card and the mini sleep sheet stay whole, in front and keep their content through rotation at every size');
});
