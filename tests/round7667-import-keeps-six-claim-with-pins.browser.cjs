// Run: node tests/round7667-import-keeps-six-claim-with-pins.browser.cjs
// Round 7667: same flaw as the save message, on the import path. The card keeps six unpinned points and a pinned
// point survives on top of those six, so an import that left points out while six pinned ones sat on the card said
// "the card keeps 6" about a card holding twelve.
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const pt = (ts, pin, n) => { const o = { ts, kind: 'manual', d: { queue: [{ id: 'aaaaaaaaaaa', title: 'q' + n }], favs: [], later: [], playlists: [] } }; if (pin) o.pin = true; return o; };
  const now = Date.now();
  const seed = [];
  for (let i = 0; i < 6; i++) seed.push(pt(now - 100000 - i * 1000, true, 'p' + i));
  for (let i = 0; i < 6; i++) seed.push(pt(now - 200000 - i * 1000, false, 'u' + i));
  await p.evaluate(a => localStorage.setItem('vp-restorepoints.v1', JSON.stringify(a)), seed);
  await boot();
  const incoming = [];
  for (let i = 0; i < 8; i++) incoming.push(pt(now - 300000 - i * 1000, false, 'in' + i));
  const file = '/tmp/round7667-points.json';
  fs.writeFileSync(file, JSON.stringify({ vpRestorePoints484: incoming }));
  await p.setInputFiles('#rpImportFile483', file);
  await p.waitForTimeout(900);
  const res = await p.evaluate(() => ({
    msg: (document.getElementById('rpMsg') || {}).textContent || '',
    kept: (() => { try { return JSON.parse(localStorage.getItem('vp-restorepoints.v1') || '[]').length; } catch (e) { return -1; } })(),
    pins: (() => { try { return JSON.parse(localStorage.getItem('vp-restorepoints.v1') || '[]').filter(x => x && x.pin === true).length; } catch (e) { return -1; } })()
  }));
  assert.equal(res.kept, 12, 'the card holds twelve after the import - six pinned and six unpinned; it held ' + res.kept);
  assert.equal(res.pins, 6, 'and the six pinned points are still there; it held ' + res.pins);
  assert.ok(!/keeps 6\./.test(res.msg), 'the message does not claim the card keeps six while twelve are on it; it said ' + JSON.stringify(res.msg));
  assert.match(res.msg, /keeps 6 unpinned, plus your pinned points/, 'it says what the six refers to; it said ' + JSON.stringify(res.msg));
  for (const [lang, re_] of [['hi', /[\u0900-\u097F]/], ['gu', /[\u0A80-\u0AFF]/]]) {
    await p.click('#langBtn');
    await p.waitForFunction(() => document.getElementById('langBtn').getAttribute('aria-busy') === 'false', null, { timeout: 60000 });
    assert.equal(await p.evaluate(() => document.documentElement.lang), lang);
    const t = await p.evaluate(() => window.T('{n} restore points imported. {d} did not fit: the card keeps 6 unpinned, plus your pinned points.'));
    assert.match(t, re_, 'the sentence a ' + lang + ' reader sees: ' + JSON.stringify(t));
    assert.ok(/\{n\}/.test(t) && /\{d\}/.test(t), 'and it still takes both counts in ' + lang + ': ' + JSON.stringify(t));
  }
  assert.deepEqual(errors, []);
  console.log('PASS an import that leaves points out with pinned ones present does not claim the card keeps six');
}).catch(e => { console.error(e); process.exitCode = 1; });
