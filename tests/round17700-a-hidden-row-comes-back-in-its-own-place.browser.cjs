// GUARD-BUDGET: 70 s - one page load, one reload, one hold.
// Round 17700 (w2): a row hidden from the library comes back in its own place, with its watched
// flag, when the undo is taken - and it is still there after a reload.
// Measured before this round: holding a chip in #recentRow hides it and offers "Chip hidden - Undo";
// the undo chip puts the row back where it was, and the store's history rows keep their done flags.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  const seed = async () => {
    await boot();
    await p.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({
        hist: [
          { id: 'aaaaaaaaaaa', title: 'AlphaOne', dur: 600, t: 600, done: true },
          { id: 'bbbbbbbbbbb', title: 'BetaTwo', dur: 300, t: 40, done: false },
          { id: 'ccccccccccc', title: 'GammaThree', dur: 300, t: 300, done: true },
        ],
        favs: [{ id: 'aaaaaaaaaaa', title: 'AlphaOne' }, { id: 'bbbbbbbbbbb', title: 'BetaTwo' }], later: [], queue: []
      }));
    });
    await boot();
    await p.waitForTimeout(1200);
  };
  const openLib = () => p.evaluate(() => {
    const vis = (e) => { const r = e.getBoundingClientRect(); return r.height > 0 && r.width > 0; };
    const b = [...document.querySelectorAll('button,a,[role=tab],[role=button]')].filter(vis)
      .find((x) => /^library$/i.test((x.textContent || '').trim()));
    if (b) { b.click(); return true; } return false;
  });
  const chips = () => p.evaluate(() => [...document.querySelectorAll('#recentRow button.chip')]
    .map((x) => (x.textContent || '').trim()).filter((t) => !/undo/i.test(t)));
  const doneFlags = () => p.evaluate(() => {
    const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    return (lib.hist || []).map((r) => r.title + ':' + (r.done === true));
  });
  const poll = async (fn, want, ms) => {
    for (let i = 0; i < Math.ceil(ms / 200); i += 1) {
      const v = await fn();
      if (want(v)) return v;
      await p.waitForTimeout(200);
    }
    return await fn();
  };

  await seed();
  await openLib();
  await p.waitForTimeout(900);
  const before = await chips();
  assert.deepEqual(before, ['AlphaOne', 'BetaTwo', 'GammaThree'], 'three recent chips in this order: ' + JSON.stringify(before));
  const beforeDone = await doneFlags();
  assert.deepEqual(beforeDone, ['AlphaOne:true', 'BetaTwo:false', 'GammaThree:true'], 'the middle row is the unwatched one: ' + JSON.stringify(beforeDone));

  await p.evaluate(() => { const c = document.querySelectorAll('#recentRow button.chip')[1]; if (c) c.scrollIntoView({ block: 'center' }); });
  await p.waitForTimeout(600);
  const chip = await p.$('#recentRow button.chip:nth-of-type(2)') || await p.$('#recentRow button.chip');
  const box = chip ? await chip.boundingBox() : null;
  assert.ok(box, 'the middle chip is on screen to hold');
  await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await p.mouse.down();
  await p.waitForTimeout(1200);
  await p.mouse.up();

  const hidden = await poll(chips, (v) => v.length === 2, 3000);
  assert.deepEqual(hidden, ['AlphaOne', 'GammaThree'], 'holding the middle chip hides it: ' + JSON.stringify(hidden));
  const offer = await poll(() => p.evaluate(() => [...document.querySelectorAll('#recentRow button, #recentRow [class*=chip]')]
    .filter((x) => { const r = x.getBoundingClientRect(); return r.height > 0 && r.width > 0; })
    .map((x) => (x.textContent || '').trim())), (v) => v.some((t) => /undo/i.test(t)), 3000);
  assert.ok(offer.some((t) => /undo/i.test(t)), 'and it offers an undo: ' + JSON.stringify(offer));

  const clicked = await p.evaluate(() => {
    const vis = (e) => { const r = e.getBoundingClientRect(); return r.height > 0 && r.width > 0; };
    const b = [...document.querySelectorAll('#recentRow button, #recentRow [class*=chip]')].filter(vis)
      .find((x) => /undo/i.test((x.textContent || '')));
    if (b) { b.click(); return true; } return false;
  });
  assert.ok(clicked, 'the undo is there to click');

  const back = await poll(chips, (v) => v.length === 3, 3000);
  assert.deepEqual(back, ['AlphaOne', 'BetaTwo', 'GammaThree'],
    'and the row comes back in its own place, not at the end: ' + JSON.stringify(back));
  const backDone = await doneFlags();
  assert.deepEqual(backDone, ['AlphaOne:true', 'BetaTwo:false', 'GammaThree:true'],
    'with its watched flag as it was: ' + JSON.stringify(backDone));

  await p.reload();
  await p.waitForTimeout(1500);
  await openLib();
  await p.waitForTimeout(900);
  const afterReload = await chips();
  assert.deepEqual(afterReload, ['AlphaOne', 'BetaTwo', 'GammaThree'],
    'and it is still in its place after a reload: ' + JSON.stringify(afterReload));
  const reloadDone = await doneFlags();
  assert.deepEqual(reloadDone, ['AlphaOne:true', 'BetaTwo:false', 'GammaThree:true'],
    'and the watched flag survives the reload: ' + JSON.stringify(reloadDone));

  console.log('PASS: a hidden library row comes back in its own place with its watched flag, and it survives a reload');
}).catch((e) => { console.error('FAIL: ' + e.message); process.exit(1); });
