// GUARD-BUDGET: 200 s - it opens a share link, presses Add, and reads the line the reload leaves.
// Run: node tests/round16529-share-add-says-it-added.browser.cjs
// Round 16529 (w2): after "Add to my playlists" the shared playlist did land, but the line that says so was written before the
// app's language pass, which put the placeholder back - so the one moment the person needs to know it worked said nothing.
// Measured at 390x844 on the base: the store held ShareMix with 2 videos and #plMsg read "Add videos to the queue, give it a
// name, and save it." instead of "Added the shared playlist "ShareMix".".
const assert = require('node:assert/strict');

process.chdir(__dirname + '/..');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.addInitScript(() => {
    try {
      if (!localStorage.getItem('vp-guard-seeded')) {
        Object.keys(localStorage).forEach((k) => { if (k.indexOf('vp-') === 0) localStorage.removeItem(k); });
        localStorage.setItem('vp-guard-seeded', '1');
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
        localStorage.setItem('vp-playlists.v1', JSON.stringify([]));
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], hist: [], later: [], favs: [] }));
      }
    } catch (e) {}
  });
  await boot();
  await p.waitForTimeout(900);
  const origin = await p.evaluate(() => location.origin);
  const payload = await p.evaluate(() => {
    const share = { n: 'ShareMix', v: [['vid00abcdef', 'V0'], ['vid01abcdef', 'V1']] };
    return btoa(unescape(encodeURIComponent(JSON.stringify(share)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  });
  await p.goto(origin + '/?pl=' + payload, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 90000 }).catch(() => {});
  await p.waitForTimeout(1200);
  const banner = await p.evaluate(() => {
    const b = document.getElementById('plShareBanner');
    return b ? (b.innerText || '').replace(/\n/g, ' | ').slice(0, 160) : '';
  });
  assert.match(banner, /Shared playlist/, 'the share link offers the playlist, got ' + JSON.stringify(banner));

  const nav = p.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => null);
  const clicked = await p.evaluate(() => {
    const b = document.getElementById('plShareBanner');
    const btn = b && [...b.querySelectorAll('button')].find((e) => /add/i.test((e.textContent || '').trim()));
    if (!btn) return 'no button';
    btn.click();
    return 'clicked';
  });
  assert.equal(clicked, 'clicked', 'the banner offers Add to my playlists');
  await nav;
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 90000 }).catch(() => {});
  await p.waitForTimeout(1500);
  const after = await p.evaluate(() => {
    const pls = JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]');
    const m = document.getElementById('plMsg');
    return { store: pls.map((x) => x.name + ':' + x.items.length), msg: m ? m.textContent.trim() : '' };
  });
  assert.deepEqual(after.store, ['ShareMix:2'], 'the shared playlist is saved, got ' + JSON.stringify(after.store));
  assert.match(after.msg, /Added the shared playlist "ShareMix"/, 'and the app says it added it, got ' + JSON.stringify(after.msg));
  console.log('PASS the shared playlist is saved and the line says it was added');
});
