// Run: node tests/round8208-recommended-follows-the-file-history.browser.cjs
// Round 8208: the Recommended shelf reads the device-file history, but it rendered once at boot and never again - a
// file opened in the same session was recorded and not shown until a reload. The shelf follows the history now.
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const assert = require('node:assert/strict');
  await boot();
  const names = () => p.evaluate(() => Array.from(document.querySelectorAll('#lpRecsList505 li')).map(li => (li.textContent || '').replace(/\s+/g, ' ').trim()));
  const stored = () => p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('vp-lphist.v1') || '{}')));
  await p.evaluate(() => { localStorage.setItem('vp-lphist.v1', JSON.stringify({ 'alpha.mp4': { p: 3, t: Math.floor(Date.now() / 1000) - 100, d: 120 } })); });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(600);
  const first = await names();
  assert.equal(first.length, 1, 'the shelf shows one seeded row: ' + JSON.stringify(first));
  assert.match(first[0], /^alpha\.mp4/, 'and it is the seeded file: ' + JSON.stringify(first));
  // opening another device file records it through the app's own writer
  const wrote = await p.evaluate(() => { if (typeof window.__vpLpHistNote505 !== 'function') return false; window.__vpLpHistNote505('beta.mp4', 90); return true; });
  assert.equal(wrote, true, 'the history writer exists');
  await p.waitForTimeout(500);
  assert.deepEqual(await stored(), ['alpha.mp4', 'beta.mp4'], 'the history recorded the new file: ' + JSON.stringify(await stored()));
  const shown = await names();
  assert.ok(shown.some(t => /^beta\.mp4/.test(t)), 'the shelf shows the file that was just opened, without a reload: ' + JSON.stringify(shown));
  assert.deepEqual(errors, []);
  console.log('PASS the Recommended shelf follows the device-file history');
}).catch(e => { console.error(e); process.exitCode = 1; });
