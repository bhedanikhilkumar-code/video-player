// Round 10146: a backup import goes through a preview dialog first (round 243 new 4), so the restore only happens after
// a person confirms it. Measured on the tip: driving the real file input with a DataTransfer and a change event raises
// the preview with "This backup file would add: ... Nothing changes until you confirm." and an Import button; declining
// leaves "Import cancelled - nothing changed." and a confirmed import lands the Watch later row and the parked row, with
// the chip counting the shelf and the shelf listing it by name.
// Before this round I read those unconfirmed runs as "the change handler never ran" - ten runs on the same file said
// otherwise: the handler ran every time, and the runs that looked dead were the preview waiting for an answer.
const fs = require('fs');
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [{ id: 'later000001', title: 'Later one' }] }));
    localStorage.setItem('vp-archive388.v1', JSON.stringify([{ id: 'park0000001', title: 'Parked one', archTs: 1700000000000 }]));
  });
  await boot();
  await p.waitForTimeout(900);
  const [download] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.click('#libExport')]);
  const backup = fs.readFileSync(await download.path(), 'utf8');
  // the device forgets both lists, so a landing restore is visible
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
    localStorage.removeItem('vp-archive388.v1');
    localStorage.removeItem('vp-lastrestore.v1');
  });
  // a new device: the page boots with the empty lists, which is also what makes the file worth a preview
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2400);
  const drop = () => p.evaluate((text) => {
    const input = document.getElementById('libImportFile');
    const dt = new DataTransfer();
    dt.items.add(new File([text], 'backup.json', { type: 'application/json' }));
    input.files = dt.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, backup);
  const dialog = () => p.evaluate(() => {
    const bg = document.getElementById('vpAskBg');
    if (!bg) return null;
    const btns = Array.from(bg.querySelectorAll('button')).map(b => ({ t: (b.textContent || '').trim(), aria: b.getAttribute('aria-label') || '' }));
    return { shown: getComputedStyle(bg).display !== 'none', text: (bg.textContent || '').trim().slice(0, 300), btns };
  });
  // first: decline, and nothing changes
  await drop();
  await p.waitForTimeout(700);
  const preview = await dialog();
  assert.ok(preview, 'the import raises a preview dialog before it changes anything');
  assert.match(preview.text, /Nothing changes until you confirm/, 'which says nothing happens until you confirm: ' + preview.text.slice(0, 160));
  const cancel = await p.evaluate(() => {
    const bg = document.getElementById('vpAskBg');
    const b = Array.from(bg.querySelectorAll('button')).find(x => /cancel|no|close|back/i.test((x.textContent || '') + (x.getAttribute('aria-label') || '')));
    if (b) { b.click(); return (b.textContent || '').trim(); }
    return null;
  });
  await p.waitForTimeout(800);
  const declined = await p.evaluate(() => ({
    msg: (document.getElementById('libBackupMsg') || {}).textContent.trim(),
    later: (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').later || []).length,
    arch: localStorage.getItem('vp-archive388.v1')
  }));
  assert.ok(cancel, 'the preview carries a way out: ' + JSON.stringify(preview.btns));
  assert.match(declined.msg, /Import cancelled - nothing changed/, 'declining says so: ' + declined.msg);
  assert.equal(declined.later, 0, 'and nothing was added to Watch later');
  assert.equal(declined.arch, null, 'and nothing landed on the shelf');
  // then: confirm, and both halves come back
  await drop();
  await p.waitForTimeout(700);
  const confirmed = await p.evaluate(() => {
    const bg = document.getElementById('vpAskBg');
    const b = Array.from(bg.querySelectorAll('button')).find(x => (x.textContent || '').trim() === 'Import');
    if (b) { b.click(); return 'Import'; }
    return null;
  });
  assert.equal(confirmed, 'Import', 'the preview offers an Import button');
  await p.waitForTimeout(3000);
  const restored = await p.evaluate(() => {
    const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    let arch = []; try { arch = JSON.parse(localStorage.getItem('vp-archive388.v1') || '[]'); } catch (e) { arch = []; }
    return {
      later: (lib.later || []).map(x => x.title), arch: (Array.isArray(arch) ? arch : []).map(x => ({ t: x.title, ts: x.archTs })),
      chip: document.getElementById('laterArchBtn388').textContent.trim(),
      msg: (document.getElementById('libBackupMsg') || {}).textContent.trim()
    };
  });
  assert.deepEqual(restored.later, ['Later one'], 'a confirmed import lands the Watch later row: ' + JSON.stringify(restored.later));
  assert.deepEqual(restored.arch.map(a => a.t), ['Parked one'], 'and the parked row: ' + JSON.stringify(restored.arch));
  assert.equal(restored.arch[0].ts, 1700000000000, 'with the time it was parked');
  assert.match(String(restored.chip).trim(), /* iconPassW3 */ /Archived \(\d+\)$/, 'the chip counts it: ' + restored.chip);
  assert.ok(restored.msg.length > 0, 'and the import says what it did: ' + restored.msg.slice(0, 120));
  await p.click('#laterArchBtn388');
  await p.waitForTimeout(800);
  const shelf = await p.evaluate(() => ({
    head: document.getElementById('lhArch388').textContent.trim(),
    rows: Array.from(document.querySelectorAll('#archList388 .lib-item')).map(r => (r.querySelector('button') || {}).textContent)
  }));
  assert.equal(shelf.head, 'Archived (1)', 'the shelf heads it: ' + shelf.head);
  assert.deepEqual(shelf.rows, ['Parked one'], 'and lists the parked row by name: ' + JSON.stringify(shelf.rows));
  assert.deepEqual(errors, []);
  console.log('PASS a confirmed import lands the parked row and the Watch later row');
}).catch(error => { console.error(error); process.exitCode = 1; });
