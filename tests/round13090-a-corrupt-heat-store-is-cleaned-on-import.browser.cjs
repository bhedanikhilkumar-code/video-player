// Round 13090 (w3-storage): a corrupt or oversized most-watched store is cleaned on the way in, not written as it arrives.
//
// The export cleans the store before it writes it (that is round 7459's rule), but a backup file is not the app: it can be
// hand-edited, truncated, or made by a build that kept more files than this one. The import now runs the same cleaner the
// export uses, so an entry that is not a heat record is refused, a bucket that is not a number is zeroed rather than drawn,
// and the store lands inside the shelf's own cap instead of above it. The result line says how many did not fit, so a
// restore that kept 40 of 47 says so rather than looking complete.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
    localStorage.setItem('vp-lphist.v1', JSON.stringify({}));
  });
  await boot();
  await p.evaluate(() => {
    window.__capR = null;
    const o = URL.createObjectURL.bind(URL);
    URL.createObjectURL = function (b) { try { b.text().then(t => { window.__capR = t; }); } catch (e) {} return o(b); };
  });
  await p.evaluate(() => document.getElementById('libExport').click());
  await p.waitForFunction(() => window.__capR !== null, null, { timeout: 20000 });
  const j = JSON.parse(await p.evaluate(() => window.__capR));

  // The 45 numbered files go in first and the four odd records after them, because the store drops by insertion order: the
  // oldest seven are the ones that do not fit, so the odd records are the ones that survive to be checked.
  const junk = {};
  for (let i = 1; i <= 45; i++) junk['file' + i + '.webm|' + (2000 + i)] = { b: [i] };
  junk['ok.webm|10'] = { b: [1, 2, 3] };
  junk['no-bar-key'] = { b: [1] };
  junk['str-buckets.webm|20'] = { b: ['x', null, 5] };
  junk['not-obj.webm|30'] = 'nope';
  j.settings = j.settings || {};
  j.settings['vp-hot288.v1'] = junk;
  await p.evaluate(() => { localStorage.removeItem('vp-hot288.v1'); window.vpConfirm = () => Promise.resolve(true); });
  await p.setInputFiles('#libImportFile', { name: 'backup2.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(j), 'utf8') });
  await p.waitForTimeout(3500);

  const out = await p.evaluate(() => {
    let m = {};
    try { m = JSON.parse(localStorage.getItem('vp-hot288.v1') || 'null') || {}; } catch (e) { m = {}; }
    return {
      n: Object.keys(m).length,
      keys: Object.keys(m),
      junkKept: Object.keys(m).filter(k => k === 'no-bar-key' || k === 'not-obj.webm|30'),
      ok: m['ok.webm|10'],
      str: (m['str-buckets.webm|20'] || {}).b,
      line: (document.getElementById('libBackupMsg') || {}).textContent.trim(),
    };
  });
  assert.equal(out.n, 40, 'the restored store lands inside the shelf\'s cap, not above it; it holds ' + out.n);
  assert.ok(out.keys.indexOf('file1.webm|2001') < 0 && out.keys.indexOf('file7.webm|2007') < 0,
    'the seven oldest records are the ones that did not fit');
  assert.ok(out.keys.indexOf('file8.webm|2008') >= 0 && out.keys.indexOf('file45.webm|2045') >= 0,
    'the 40 newest came back');
  assert.deepEqual(out.junkKept, [], 'the entries that are not a heat record are refused');
  assert.ok(out.ok && Array.isArray(out.ok.b) && out.ok.b.length === 3 && out.ok.b[0] === 1, 'a sound record comes back untouched');
  assert.ok(Array.isArray(out.str) && out.str.length === 3 && out.str[0] === 0 && out.str[1] === 0 && out.str[2] === 5,
    'a bucket that is not a number is zeroed rather than kept as a string: ' + JSON.stringify(out.str));
  assert.match(out.line, /most-watched lists are full: 7/, 'the result line names how many did not fit; it reads ' + JSON.stringify(out.line));
  assert.deepEqual(errors, []);
  console.log('PASS a corrupt or oversized most-watched store is cleaned on import and lands inside the shelf\'s cap');
}).catch(error => { console.error(error); process.exitCode = 1; });
