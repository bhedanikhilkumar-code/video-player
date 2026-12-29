// The import preview counts what a backup would add before you confirm. It already trimmed the
// queue and Watch later counts to their 50-row caps, but counted every history row - so a backup
// promised "History +3" on a device whose history was already at its cap, and the import then
// dropped all three. The history count follows the cap now.
const assert = require('node:assert/strict');
const cap = 20, day = 86400000;
const hist = () => { const a = []; for (let i = 1; i <= cap; i++) a.push({ id: 'hh' + String(i).padStart(9, '0'), title: 'watched ' + i, ts: Date.now() - i * day }); return a; };
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(h => {
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: h }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, histCap395: 20 }));
  }, hist());
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.evaluate(() => { window.vpConfirm = msg => { window.__lastConfirm = msg; return Promise.resolve(false); }; });
  const backup = {
    app: 'hd-video-player', version: 2,
    queue: [{ id: 'qq000000001', title: 'queued video' }],
    history: [
      { id: 'xx000000001', title: 'old one', ts: Date.now() - 900 * day },
      { id: 'xx000000002', title: 'old two', ts: Date.now() - 901 * day },
      { id: 'xx000000003', title: 'old three', ts: Date.now() - 902 * day }
    ]
  };
  await p.locator('#libImportFile').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
  const msg = await p.evaluate(() => new Promise(resolve => setTimeout(() => resolve(window.__lastConfirm || ''), 700)));
  assert.ok(msg, 'the preview dialog still appears for the new queue row');
  assert.match(msg, /Queue \+1/, 'the preview counts the queue row: ' + msg);
  assert.ok(!/History/.test(msg), 'the preview does not promise history rows that cannot fit: ' + msg);
  assert.deepEqual(errors, []);
  console.log('PASS the import preview does not promise history rows past the cap');
}).catch(e => { console.error(e); process.exitCode = 1; });
