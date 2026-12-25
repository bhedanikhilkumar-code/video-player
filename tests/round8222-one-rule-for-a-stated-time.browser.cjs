// Round 8222: three rounds tonight taught three stores to read a time stated as a digits-only string - downloads
// (8214), timed notes (8217), chapters (8220) - and each carried its own copy of the rule, which is the fork this
// lane's own rule forbids. The moments store was the one left behind: its reader (cleanMarks261) and its restore
// each validated inline with a numeric-only rule, so a moment whose time came back as "120" from another build was
// dropped by both. One helper decides now, used by all four stores, and this test proves the two halves that
// matter: the rule at its boundaries, and the moments store reading a stated time on the way in and on the way out.
// The source shape is asserted too - exactly one copy of the digits-only rule may exist in the page.
const assert = require('node:assert/strict'), fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();

  // 1. the one rule, at its boundaries
  const t = (v) => p.evaluate((v) => window.__vpStatedTime(v), v);
  assert.equal(await t(30), 30, 'a number is a time');
  assert.equal(await t('120'), 120, 'a digits-only string is a time');
  assert.equal(await t('0007'), 7, 'leading zeros are still a number');
  assert.equal(await t('yesterday'), null, 'a word is not a time');
  assert.equal(await t('1e3'), null, 'an exponent form is not read');
  assert.equal(await t('-5'), null, 'a signed string is not read');
  assert.equal(await t(' 12'), null, 'whitespace is not trimmed away');
  assert.equal(await t('99999999999999999999'), null, 'past the safe integer range is not a time');
  assert.equal(await t(NaN), null, 'NaN is not a time');
  assert.equal(await t(Infinity), null, 'Infinity is not a time');
  assert.equal(await t(null), null, 'null is not a time');

  // 2. the moments store: a reader that accepts a stated time, and a restore that keeps it
  const id = 'dQw4w9WgXcQ';
  // the reader's cleaner is not exported, so the rule is proved through the store, which is what a person sees
  await p.evaluate(([id]) => localStorage.setItem('vp-marks.v1', JSON.stringify({ [id]: [{ t: '120', name: 'string time' }, { t: 90, name: 'number time' }] })), [id]);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(400);
  const kept = await p.evaluate(() => {
    const out = window.__vpCleanMarks261({ dQw4w9WgXcQ: [{ t: '120', name: 'string time' }, { t: 90, name: 'number time' }, { t: 'yesterday' }] });
    return (out.dQw4w9WgXcQ || []).map(m => m.t);
  });
  assert.deepEqual(kept, [90, 120], 'the reader keeps both usable moments, the stated string time read as 120: ' + JSON.stringify(kept));

  // 3. the restore keeps a stated time too, where it used to drop the row
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  const [dl] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  const base = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  const incoming = Object.assign({}, base, { moments: { aaaaaaaaaaa: [{ t: '150', name: 'restored string' }, { t: 'yesterday' }] } });
  await p.evaluate(() => { localStorage.setItem('vp-marks.v1', '{}'); window.vpConfirm = async () => true; });
  const loaded = p.waitForEvent('load').catch((e) => { throw new Error('round8222-one-rule-for-a-stated-time: the page\'s load event never fired within its timeout - the state this guard reads below comes after that load, so a timeout here is the finding, not a slow box: ' + e.message); });
  await p.locator('#libImportFile').setInputFiles({ name: 'm.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(incoming)) });
  await p.waitForTimeout(2500);
  await loaded; await p.waitForFunction(() => window.__vpMainOk325);
  const after = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-marks.v1') || '{}'));
  const rows = after['aaaaaaaaaaa'] || [];
  assert.equal(rows.length, 1, 'only the moment with a usable time is restored: ' + JSON.stringify(rows));
  assert.equal(rows[0].t, 150, 'and its stated string time is read as 150: ' + JSON.stringify(rows[0]));

  // 4. one copy of the rule in the page
  const src = await p.evaluate(async () => {
  const page = await (await fetch('/index.html')).text();
  const names = [...page.matchAll(/<script src="([^"]+\.js)"/g)].map(m => m[1]);
  let all = page;
  for (const n of names) all += await (await fetch('/' + n)).text();
  return all;
});
  // the safe-range constant belongs to this rule alone, so counting it counts the rule
  const copies = (src.match(/9007199254740991/g) || []).length;
  assert.equal(copies, 1, 'the stated-time rule exists once, in the helper: ' + copies);
  assert.deepEqual(errors, []);
  console.log('PASS one rule decides a stated time, and the moments store reads it on the way in and out');
}).catch(e => { console.error(e); process.exitCode = 1; });
