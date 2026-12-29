// GUARD-BUDGET: 45 s - one boot, no video, no page interaction beyond the patch.
// Round 13772 (lane 13): a row whose Save link is gone stops promising the 15 minutes.
//
// The download queue's Save row carries two sentences. One is its state ("Save link is no longer available. Download again
// from this row."), the other is the retention line ("The server keeps each file for 15 minutes, so save it before then.").
// The retention line's branch was `left <= 0 && !it.saveState8878`, so any row that had been checked - including one the check
// found gone - fell through to the retention sentence, and one row told a person both that the file was gone and to save it
// before the 15 minutes were up.
//
// That state cannot be seeded: finished queue rows are never restored, so only a real download reaches it. This guard drives
// the shipped function instead. The bundle is intercepted on its way to the page and two things are added to the app-2 route
// only - the function is exposed on window, and the row list it walks is taken from window.__saveAgeRows8878 when the guard
// sets one. The app is untouched; the page that runs is the shipped one.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const bundle = fs.readdirSync(root).find((f) => /^app-2\.[0-9a-f]{10}\.js$/.test(f));
assert.ok(bundle, 'the page names an app-2 bundle');

const EXPOSE = 'window.__saveAgePaint8878 = saveAgePaint8878;';

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.route('**/app-2.*.js', (route) => {
    let body = fs.readFileSync(path.join(root, bundle), 'utf8');
    const at = body.indexOf('function saveAgePaint8878() {');
    assert.ok(at > 0, 'saveAgePaint8878 is still where this guard expects it in ' + bundle);
    body = body.slice(0, at) + 'function saveAgePaint8878() { ' + EXPOSE + body.slice(at + 'function saveAgePaint8878() {'.length);
    const rows = body.indexOf('Q.forEach(function (it) {', at);
    assert.ok(rows > at, 'saveAgePaint8878 still walks a row list');
    body = body.slice(0, rows) + '(window.__saveAgeRows8878 || Q).forEach(function (it) {' + body.slice(rows + 'Q.forEach(function (it) {'.length);
    route.fulfill({ status: 200, contentType: 'application/javascript', body });
  });
  await boot();

  const seen = await p.evaluate(() => {
    assert = null;
    const now = Date.now();
    const row = (extra) => Object.assign({ status: 'done', started8878: now - 20 * 60 * 1000, _saveAge8878: { textContent: '' } }, extra);
    const gone = row({ saveState8878: 'gone' });
    const expired = row({});
    const fresh = row({ started8878: now - 60 * 1000 });
    const paint = window.__saveAgePaint8878;
    if (typeof paint !== 'function') return { error: 'the page did not expose the shipped saveAgePaint8878' };
    window.__saveAgeRows8878 = [gone, expired, fresh];
    paint();
    return { gone: gone._saveAge8878.textContent, expired: expired._saveAge8878.textContent, fresh: fresh._saveAge8878.textContent };
  });
  assert.ok(!seen.error, seen.error || '');
  console.log('rows: gone ' + JSON.stringify(seen.gone) + ', expired ' + JSON.stringify(seen.expired) + ', fresh ' + JSON.stringify(seen.fresh));
  assert.ok(/may have expired/.test(seen.expired), 'an expired unchecked row still warns, saw ' + JSON.stringify(seen.expired));
  assert.ok(/keeps each file for 15 minutes/.test(seen.fresh), 'a fresh row still carries the retention sentence, saw ' + JSON.stringify(seen.fresh));
  assert.ok(!/keeps each file for 15 minutes/.test(seen.gone), 'a row whose link is gone does not promise the 15 minutes, saw ' + JSON.stringify(seen.gone));
}).catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });
