/* Round 3564: the dock's title bar is 26px tall and full width, which is an easy hit but short of the 44px
   rule - the reason that is acceptable is that a 44px chip in the row goes to the same place. This pins
   both routes: the title button and the "Back to player" chip each bring the dock back to the full player
   on their own, and both exist, so the short wide bar can never become the only way back. */
const assert = require('node:assert/strict');
const fx = require('./vp-fixtures.cjs');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await p.goto('http://localhost:8538/?cb=back3564', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(600);
  await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
  await p.fill('#linkInput', 'dQw4w9WgXcQ');
  await p.click('#loadBtn');
  await p.waitForTimeout(1500);
  const present = await p.evaluate(() => {
    const t = document.getElementById('miniTitle');
    const b = document.getElementById('miniBack');
    return { title: !!t, chip: !!b, titleLabel: t ? t.getAttribute('aria-label') : null, chipText: b ? b.textContent.trim() : null };
  });
  console.log('ROUTES ' + JSON.stringify(present));
  assert.ok(present.title, 'the dock has a title button');
  assert.ok(present.chip, 'and a Back to player chip');
  assert.ok(/back to player/i.test(present.titleLabel || ''), 'the title says where it goes (' + present.titleLabel + ')');
  assert.ok(/back to player/i.test(present.chipText || ''), 'the chip says the same (' + present.chipText + ')');

  async function dockIt() {
    for (let i = 0; i < 30; i++) {
      await p.evaluate(() => window.scrollBy(0, 400));
      await p.waitForTimeout(100);
      if (await p.evaluate(() => document.getElementById('playerDock').classList.contains('is-mini'))) return true;
    }
    return false;
  }
  const results = {};
  for (const id of ['miniTitle', 'miniBack']) {
    assert.ok(await dockIt(), 'the dock comes back after scrolling away (' + id + ' run)');
    await p.waitForTimeout(400);
    await p.evaluate((elId) => document.getElementById(elId).click(), id);
    await p.waitForTimeout(700);
    results[id] = await p.evaluate(() => ({
      mini: document.getElementById('playerDock').classList.contains('is-mini'),
      playerTop: Math.round(document.getElementById('player').getBoundingClientRect().top)
    }));
  }
  console.log('RESULT ' + JSON.stringify(results));
  assert.equal(results.miniTitle.mini, false, 'the title brings the full player back on its own');
  assert.equal(results.miniBack.mini, false, 'and so does the Back to player chip');
  assert.ok(results.miniTitle.playerTop < 200, 'the player is back in view after the title (' + results.miniTitle.playerTop + 'px)');
  assert.ok(results.miniBack.playerTop < 200, 'and after the chip (' + results.miniBack.playerTop + 'px)');
  assert.deepEqual(errors, []);
  console.log('PASS 3564: the title button and the Back to player chip each return to the full player on their own');
});
