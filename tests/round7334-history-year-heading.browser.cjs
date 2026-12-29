// History day headings left the year out, so a row from a previous year read exactly like one from
// this year - two December rows a year apart looked like the same day, and the older one had no
// sign it was old. A date outside the current year now carries its year.
const assert = require('node:assert/strict');
const now = Date.now(), day = 86400000;
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const old = new Date(now - 400 * day);
  // Round 7365: "an hour ago" is yesterday when the suite runs just after midnight, so the today row
  // sat under a "Yesterday" heading and the test failed for the clock, not for the code. Pin it to a
  // minute past local midnight instead.
  const today = new Date(); today.setHours(0, 5, 0, 0);
  const hist = [
    { id: 'today000001', title: 'Watched today', ts: today.getTime() },
    { id: 'old00000001', title: 'Watched last year', ts: old.getTime() }
  ];
  await p.evaluate(h => {
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: h }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ histDay478: true }));
  }, hist);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  await p.waitForTimeout(400);
  const heads = await p.evaluate(() => Array.prototype.map.call(document.querySelectorAll('#histList .hist-day span'), e => e.textContent));
  assert.equal(heads.length, 2, 'two day headings: ' + JSON.stringify(heads));
  assert.equal(heads[0], 'Today', 'today keeps its heading: ' + JSON.stringify(heads));
  assert.match(heads[1], new RegExp('\\b' + old.getFullYear() + '\\b'), 'the older day carries its year: ' + JSON.stringify(heads));
  assert.deepEqual(errors, []);
  console.log('PASS a history day from another year carries its year');
}).catch(e => { console.error(e); process.exitCode = 1; });
