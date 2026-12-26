// Round 14458 (w11): a rating the browser refuses is not called saved, and the stars do not move.
//
// The rating store is one localStorage key, and its write can be refused (full storage, a blocked site, a private window).
// The refusal path returns before the "Rating saved" sentence, before the rating-change event and before the repaint - so
// the row keeps showing the stars the store actually holds and the person is told their change was lost. The guard drives
// exactly that: the store refuses the write, a star is tapped, and the assertions are that nothing claims a save, that the
// stars still read the old value, and that the storage warning is the sentence that arrives instead.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.addInitScript(() => {
    const orig = Storage.prototype.setItem;
    window.__origSet = orig;
    Storage.prototype.setItem = function (k, v) {
      if (k === 'vp-rate.v1') {
        const e = new Error('the quota is full');
        e.name = 'QuotaExceededError';
        throw e;
      }
      return orig.call(this, k, v);
    };
  });
  const fake = require('./fake-player-iframe.cjs');
  const play = require('./play-link.cjs');
  await p.context().route('**/oembed**', (r) => r.fulfill({
    status: 200,
    contentType: 'application/json',
    headers: { 'access-control-allow-origin': '*' },
    body: JSON.stringify({ title: 'Refused rating', author_name: 'Probe' })
  }));
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(500);
  await fake.install(p);
  await play.playLink(p);
  await p.waitForTimeout(700);
  const fav = await p.$('#favBtn');
  assert.ok(fav, 'the player offers the favourite chip');
  await fav.click({ force: true });
  await p.waitForTimeout(600);
  await p.evaluate(() => {
    window.__said = [];
    const t = document.querySelector('#vpToast');
    let last = '';
    setInterval(() => {
      const n = t ? (t.innerText || '').replace(/\s+/g, ' ').trim() : '';
      if (n && n !== last) window.__said.push(n);
      last = n;
    }, 40);
  });
  const stars = await p.$$('.rate-star');
  assert.equal(stars.length, 5, 'the rating row carries five stars');
  await stars[3].click();
  await p.waitForTimeout(3000);
  const out = await p.evaluate(() => ({
    stored: localStorage.getItem('vp-rate.v1'),
    pressed: [...document.querySelectorAll('.rate-star')].map((b) => b.getAttribute('aria-pressed')),
    said: window.__said
  }));
  assert.equal(out.stored, null, 'the refused write left no rating in the store');
  assert.ok(!out.said.some((s) => /rating saved/i.test(s)),
    'no sentence claims the rating was saved, got: ' + JSON.stringify(out.said));
  assert.ok(!out.said.some((s) => /rating cleared/i.test(s)),
    'and none claims a rating was cleared, got: ' + JSON.stringify(out.said));
  assert.ok(out.pressed.every((v) => v === 'false'),
    'the stars still read the value the store holds, got: ' + JSON.stringify(out.pressed));
  assert.ok(out.said.some((s) => /could not save/i.test(s)),
    'the failure is said in words a person can act on, got: ' + JSON.stringify(out.said));
});
