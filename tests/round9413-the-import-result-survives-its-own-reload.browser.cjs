// Round 9413: an import that restored settings reloads the page, and the result line - what came back, right after the
// person replaced their data - was written into the card and erased by that reload. The line is now kept on the device
// before the reload and shown once afterwards. Round 3318 pins the sentence appearing before the reload; this pins it
// appearing after, and only once.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const text = () => p.evaluate(() => { const el = document.getElementById('libBackupMsg'); return el ? String(el.textContent || '') : '(no element)'; });
  const ready = () => p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'dQw4w9WgXcQ', title: 'Queued' }], favs: [{ id: '9bZkp7q19f0', title: 'Fav' }], later: [], hist: [{ id: 'kJQP7kiw5Fk', title: 'Hist', ts: Date.now(), t: 12, dur: 100 }], qcur: null }));
  });
  await p.reload(); await ready(); await p.waitForTimeout(800);
  const [download] = await Promise.all([
    p.waitForEvent('download', { timeout: 30000 }),
    p.evaluate(() => { const b = document.getElementById('libExport'); if (b) b.click(); })
  ]);
  const file = '/tmp/round9413-backup.json';
  await download.saveAs(file);
  // a new device: nothing but the settings the app needs to boot
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await p.reload(); await ready(); await p.waitForTimeout(700);
  // a marker the reload erases, so the assertion below cannot pass on the pre-reload page
  await p.evaluate(() => { window.__pre9413 = 1; });
  await p.locator('#libImportFile').setInputFiles(file);
  await p.waitForTimeout(1200);
  const asked = await p.evaluate(() => {
    const bg = document.getElementById('vpAskBg');
    if (!bg) return false;
    const b = Array.from(bg.querySelectorAll('button')).find(x => /import/i.test(x.textContent || ''));
    if (b) { b.click(); return true; }
    return false;
  });
  assert.ok(asked, 'the import asked before it changed anything, and the confirm was answered');
  // the reload is the event under test: wait for the marker to be gone and the page to be ready again
  await p.waitForFunction(() => !window.__pre9413 && window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(700);
  const after = await text();
  assert.match(after, /Imported 1 queued/, 'the result line is on screen after the reload: ' + JSON.stringify(after.slice(0, 200)));
  assert.match(after, /History restored: 1/, 'and it still names what came back, not a fragment: ' + JSON.stringify(after.slice(0, 200)));
  const record = await p.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-lastrestore.v1') || 'null'); } catch (e) { return 'ERR'; } });
  assert.ok(record && typeof record.text === 'string' && record.text.trim(), 'the storage card still has the restore record: ' + JSON.stringify(record).slice(0, 160));
  assert.ok(!record.line, 'the kept line is taken out of the record as it is shown: ' + JSON.stringify(record).slice(0, 160));
  // a later open does not claim the same restore again
  await p.reload(); await ready(); await p.waitForTimeout(700);
  const again = await text();
  assert.equal(again.trim(), '', 'the sentence is shown once, not on every open: ' + JSON.stringify(again.slice(0, 120)));
  console.log('PASS the import result survives its own reload and is shown once (' + after.slice(0, 90) + ')');
}).catch(e => { console.error(e); process.exitCode = 1; });
