// Round 11296: the import writes the queue modes and ignores whether the device kept them, then counts the settings as
// back. A cleared device whose queue-mode write was refused read "Settings restored. Reloading to apply…" and reloaded
// into a device that held no queue modes at all. Observable: the line does not claim a settings restore the store did
// not keep, and it says the queue modes could not be saved.
const fs = require('fs');
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const KEY = 'vp-queue-modes.v1';
  await p.evaluate((key) => {
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
    localStorage.setItem(key, JSON.stringify({ shuffle: true, repeat: false, auto: false }));
  }, KEY);
  await boot();
  await p.waitForTimeout(900);
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.click('#libExport')]);
  const bk = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  assert.ok(bk.settings && bk.settings.queueModes, 'the file carries the queue modes');
  assert.equal(bk.settings.queueModes.shuffle, true, 'the file carries shuffle on');
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1800);
  await p.evaluate((key) => {
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === key) { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; }
      return real.call(this, k, v);
    };
  }, KEY);
  await p.evaluate((text) => {
    const input = document.getElementById('libImportFile');
    const dt = new DataTransfer(); dt.items.add(new File([text], 'b.json', { type: 'application/json' }));
    input.files = dt.files; input.dispatchEvent(new Event('change', { bubbles: true }));
  }, JSON.stringify(bk));
  await p.waitForTimeout(1200);
  /* Round 17121 (w3): this pressed the confirm once and never checked the press landed, so a card that had not painted
     inside 1200 ms left the guard measuring an import that never happened and blaming the app for the result line.
     The press waits for the card, reports whether it found the button, and the guard fails on that instead. */
  await p.waitForSelector('#vpAskBg button', { timeout: 10000 }).catch(() => {});
  const pressed = await p.evaluate(() => {
    const bg = document.getElementById('vpAskBg');
    if (!bg) return false;
    const b = Array.from(bg.querySelectorAll('button')).find(x => (x.textContent || '').trim() === 'Import');
    if (!b) return false;
    b.click();
    return true;
  });
  assert.ok(pressed, 'the import confirm was on screen to press');
  await p.waitForTimeout(900);
  const before = await p.evaluate((key) => ({
    msg: ((document.getElementById('libBackupMsg') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
    held: localStorage.getItem(key)
  }), KEY);
  await p.waitForTimeout(2500);
  const after = await p.evaluate((key) => ({
    msg: ((document.getElementById('libBackupMsg') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
    held: localStorage.getItem(key),
    last: (function () { try { return JSON.parse(localStorage.getItem('vp-lastrestore.v1') || 'null'); } catch (e) { return null; } })()
  }), KEY);
  const said = (before.msg + ' ' + after.msg + ' ' + ((after.last && after.last.text) || '') + ' ' + ((after.last && after.last.line) || '')).replace(/\s+/g, ' ').trim();
  assert.equal(after.held, null, 'the device really refused the queue modes: ' + String(after.held));
  assert.doesNotMatch(said, /Settings restored/i, 'the line does not claim the settings were restored: ' + said);
  assert.match(said, /queue mode|refused|could not/i, 'it says the queue modes could not be saved: ' + said);
  assert.deepEqual(errors, []);
  console.log('PASS a refused queue-mode import is not called restored');
}).catch(error => { console.error(error); process.exitCode = 1; });
