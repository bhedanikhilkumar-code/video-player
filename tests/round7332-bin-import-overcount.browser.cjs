// The Recently removed bin holds 20 at most. The backup import pushed every bin entry it accepted,
// then sorted and cut the list to 20 - but the count it handed back (and the result line printed)
// was the number it accepted, so a backup with more entries than fit reported rows that were never
// there. Round 7332 counts what actually stayed and says how many did not fit.
const assert = require('node:assert/strict');
const binItem = (prefix, i, at) => ({ list: 'favs', at, item: { id: prefix + String(i).padStart(9, '0'), title: 'video ' + i } });
const seeded = () => { const a = []; for (let i = 1; i <= 20; i++) a.push(binItem('bn', i, Date.now() - 3600000 + i)); return a; };
const backup = () => { const a = []; for (let i = 1; i <= 5; i++) a.push(binItem('bp', i, Date.now() - 7200000 + i)); return { app: 'hd-video-player', version: 2, bin: a }; };
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(b => { localStorage.setItem('vp-bin.v1', JSON.stringify(b)); localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] })); }, seeded());
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const before = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-bin.v1') || '[]').length);
  assert.equal(before, 20, 'the bin starts full at twenty: ' + before);
  await p.evaluate(() => { window.vpConfirm = null; });
  await p.locator('#libImportFile').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup())) });
  const msg = await p.evaluate(() => new Promise(resolve => {
    const seen = [];
    const el = document.getElementById('libBackupMsg');
    const iv = setInterval(() => { if (el && el.textContent) seen.push(el.textContent); }, 60);
    setTimeout(() => { clearInterval(iv); resolve(seen.join(' | ')); }, 1000);
  }));
  const after = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-bin.v1') || '[]').length);
  assert.equal(after, 20, 'the bin stays at its twenty: ' + after);
  assert.ok(!/Recently removed restored: 5/.test(msg), 'the result does not claim five restored when none fit: ' + msg.slice(0, 300));
  assert.match(msg, /recently removed list is full at 20: 5/, 'the result says the five entries did not fit: ' + msg.slice(0, 300));
  assert.deepEqual(errors, []);
  console.log('PASS the bin import counts what actually stayed and says how many did not fit');
}).catch(e => { console.error(e); process.exitCode = 1; });
