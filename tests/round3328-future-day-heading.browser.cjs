// Group by day put a video watched on a phone whose clock ran ahead under the "Today" heading,
// mixed in with today's real rows, and kept it there until the date caught up. A row later than
// today now gets its own date heading.
const assert = require('node:assert/strict');
const now = Date.now(), day = 86400000;
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const hist = [
    { id: 'future00001', title: 'From the phone with a fast clock', ts: now + 5 * day },
    { id: 'today000001', title: 'Watched today', ts: now - 3600000 }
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
  const fd = new Date(now + 5 * day);
  const fmtOpts = { weekday: 'short', day: 'numeric', month: 'short' };
  if (fd.getFullYear() !== new Date(now).getFullYear()) fmtOpts.year = 'numeric';
  const expected = fd.toLocaleDateString('en-US', fmtOpts);
  assert.equal(heads.length, 2, 'two day headings, not one: ' + JSON.stringify(heads));
  assert.equal(heads[0], expected, 'the future row carries its own date: ' + JSON.stringify(heads));
  assert.equal(heads[1], 'Today', 'today keeps its heading: ' + JSON.stringify(heads));
  assert.deepEqual(errors, []);
  console.log('PASS a row from the future gets its own date heading, not Today');
}).catch(e => { console.error(e); process.exitCode = 1; });
