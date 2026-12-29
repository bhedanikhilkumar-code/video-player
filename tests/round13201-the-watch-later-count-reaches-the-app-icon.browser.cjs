// Round 13201 (w6): the Watch later count on the app icon, measured rather than assumed.
//
// The setting puts the number of videos waiting in Watch later on the app's icon, and takes it off again when it is turned
// off. It is off by default and no test in the tree named it. w19 measured the control clean; this is that measurement.
//
// What is driven: Watch later holds three videos and the app's badge calls are recorded rather than performed, because a
// headless page has no icon to badge. The box is ticked, then unticked, then the page is reloaded with it left ticked.
// Run: NODE_PATH=/tmp/vp6/node_modules node tests/round13201-the-watch-later-count-reaches-the-app-icon.browser.cjs
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot }) => {
  const fake = require('./fake-player-iframe.cjs');
  const play = require('./play-link.cjs');
  await c.addInitScript(() => {
    if (location.hostname !== 'localhost') return;
    try {
      localStorage.setItem('vp-tour.v1', '1');
      if (!localStorage.getItem('vp-prefs.v1')) localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      if (!localStorage.getItem('vp-library.v1')) localStorage.setItem('vp-library.v1', JSON.stringify({
        qcur: null, queue: [], favs: [], hist: [], playlists: [],
        later: [
          { id: 'dQw4w9WgXcQ', title: 'Waiting one' },
          { id: 'oHg5SJYRHA0', title: 'Waiting two' },
          { id: 'aaaaaaaaaaa', title: 'Waiting three' },
        ],
      }));
      window.__badgeCalls = [];
      try {
        Object.defineProperty(navigator, 'setAppBadge', { configurable: true, value: function (n) { window.__badgeCalls.push(['set', n]); return Promise.resolve(); } });
        Object.defineProperty(navigator, 'clearAppBadge', { configurable: true, value: function () { window.__badgeCalls.push(['clear']); return Promise.resolve(); } });
      } catch (e) { window.__badgeStubError = String(e); }
    } catch (e) {}
  });
  await boot();
  // the row lives in the player controls, which only exist while a video plays
  await fake.install(p);
  await play.playLink(p);
  await p.waitForTimeout(500);

  const calls = () => p.evaluate(() => (window.__badgeCalls || []).slice());
  const box = p.locator('#badgeLater');
  const row = p.locator('#badgeLaterRow');
  await row.waitFor({ state: 'attached', timeout: 10000 });
  if (await row.isHidden()) throw new Error('the badge row stays hidden even with a badge API on the page');
  assert.equal(await box.isChecked(), false, 'the box does not start unticked');
  assert.deepEqual(await calls(), [], 'the badge was touched before the box was ticked');

  await box.check();
  await p.waitForTimeout(600);
  const afterOn = await calls();
  const set = afterOn.filter((c) => c[0] === 'set').map((c) => c[1]);
  assert.ok(set.length > 0, 'ticking the box put nothing on the icon: ' + JSON.stringify(afterOn));
  assert.equal(set[set.length - 1], 3, 'the icon was given ' + set[set.length - 1] + ' where three videos wait');

  await box.uncheck();
  await p.waitForTimeout(600);
  const afterOff = await calls();
  assert.ok(afterOff.some((c) => c[0] === 'clear'), 'unticking the box left the count on the icon: ' + JSON.stringify(afterOff));

  await box.check();
  await p.waitForTimeout(400);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2500);
  assert.equal(await p.evaluate(() => document.getElementById('badgeLater').checked), true, 'the box did not survive the reload');
  const afterReload = await calls();
  const setAgain = afterReload.filter((c) => c[0] === 'set').map((c) => c[1]);
  assert.ok(setAgain.includes(3), 'after the reload the icon was never given the count: ' + JSON.stringify(afterReload));

  console.log('Round 13201: the Watch later count reaches the app icon, comes off when unticked, and returns after a reload');
});
