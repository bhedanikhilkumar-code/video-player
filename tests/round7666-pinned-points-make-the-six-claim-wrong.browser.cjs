// Run: node tests/round7666-pinned-points-make-the-six-claim-wrong.browser.cjs
// Round 7666: the restore-point card keeps the newest six points, and a pinned point survives on top of those six
// (round 483 documents twelve at most). The save message said "this card keeps 6" even when six pinned points were
// still there, so it named a capacity the card did not have at that moment.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const pt = (ts, pin) => { const o = { ts, kind: 'manual', d: { queue: [{ id: 'aaaaaaaaaaa', title: 'queued' }], favs: [], later: [], playlists: [] } }; if (pin) o.pin = true; return o; };
  const now = Date.now();
  const seed = [];
  for (let i = 0; i < 6; i++) seed.push(pt(now - 100000 - i * 1000, true));   // six pinned
  for (let i = 0; i < 6; i++) seed.push(pt(now - 200000 - i * 1000, false));  // six unpinned
  await p.evaluate(a => localStorage.setItem('vp-restorepoints.v1', JSON.stringify(a)), seed);
  await boot();
  // Save one more: an unpinned point goes, the pinned six stay
  await p.evaluate(() => { const c = document.getElementById('restorePoints483') || document.querySelector('#rpSave'); if (c) c.scrollIntoView(); });
  await p.evaluate(() => { const b = document.getElementById('rpSave'); if (b) b.click(); });
  await p.waitForTimeout(500);
  const res = await p.evaluate(() => ({
    msg: (document.getElementById('rpMsg') || {}).textContent || '',
    kept: (() => { try { return JSON.parse(localStorage.getItem('vp-restorepoints.v1') || '[]').length; } catch (e) { return -1; } })(),
    pins: (() => { try { return JSON.parse(localStorage.getItem('vp-restorepoints.v1') || '[]').filter(x => x && x.pin === true).length; } catch (e) { return -1; } })()
  }));
  assert.equal(res.kept, 12, 'the card still holds twelve points - six pinned and six unpinned; it held ' + res.kept);
  assert.equal(res.pins, 6, 'and the six pinned points survived the save; it held ' + res.pins);
  assert.ok(!/this card keeps 6/.test(res.msg), 'the message does not claim the card keeps six while twelve are on it; it said ' + JSON.stringify(res.msg));
  assert.match(res.msg, /oldest unpinned point was dropped/, 'it says which point went; it said ' + JSON.stringify(res.msg));
  for (const [lang, re_] of [['hi', /[\u0900-\u097F]/], ['gu', /[\u0A80-\u0AFF]/]]) {
    await p.click('#langBtn');
    await p.waitForFunction(() => document.getElementById('langBtn').getAttribute('aria-busy') === 'false', null, { timeout: 60000 });
    assert.equal(await p.evaluate(() => document.documentElement.lang), lang);
    const t = await p.evaluate(() => window.T('Restore point saved. The oldest unpinned point was dropped.'));
    assert.match(t, re_, 'the sentence a ' + lang + ' reader sees: ' + JSON.stringify(t));
  }
  assert.deepEqual(errors, []);
  console.log('PASS saving a point with six pinned ones says the unpinned one went, not that the card keeps six');
}).catch(e => { console.error(e); process.exitCode = 1; });
