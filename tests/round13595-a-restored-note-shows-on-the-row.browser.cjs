// GUARD-BUDGET: 60 s - it exports a file, wipes the device, imports it and reads one row; the round trip measured ~24 s.
//
// Round 13606 (w9-notes): a note that comes back in the store is a note the person can see.
//
// round13516 proves the store round trip - every store the backup carries comes back - but a store is not a screen. A
// note that returns to localStorage and never shows on the row is what a person reports as "my notes are gone", and no
// store-level guard can see it. The app already draws the mark: an <i class="note-badge">📝 Note</i> on every row that has
// a saved note, with the title "This video has a note" (round 116). This drives that, across a backup.
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const ID = 'aaaaaaaaaa1';
  const NOTE = 'a note the row should show';
  await p.evaluate((seed) => {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-notes.v1', JSON.stringify({ [seed.id]: seed.note }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [{ id: seed.id, title: 'Q one', url: 'https://youtu.be/' + seed.id }], favs: [], later: [], hist: [], qcur: null
    }));
  }, { id: ID, note: NOTE });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  const badges = async () => {
    await p.evaluate(() => { const a = document.querySelector('#featBand a[href="#library"]'); if (a) a.click(); });
    await p.waitForTimeout(900);
    return p.evaluate(() => [...document.querySelectorAll('#library .note-badge')]
      .map((e) => ({ text: (e.textContent || '').trim(), title: e.getAttribute('title') || '' })));
  };

  const before = await badges();
  assert.ok(before.some((b) => /Note/.test(b.text)), 'premise: the row shows its note mark before any export (' + JSON.stringify(before) + ')');

  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.locator('#libExport').click()]);
  const text = fs.readFileSync(await dl.path(), 'utf8');
  await p.evaluate(() => { localStorage.clear(); });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(500);
  const wiped = await p.evaluate(() => localStorage.getItem('vp-notes.v1'));
  assert.equal(wiped, null, 'premise: the device is empty before the import');

  await p.evaluate(() => { window.vpConfirm = async () => true; });
  const nav = p.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 25000 }).catch(() => null);
  await p.locator('#libImportFile').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(text, 'utf8') });
  await nav;
  assert.ok(await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }).then(() => true).catch(() => false),
    'round13595-a-restored-note-shows-on-the-row: the app finished booting (window.__vpMainOk325) - the state this guard reads below is an '
    + 'unbooted page without it, and an unbooted page can satisfy the assertion for the wrong reason');
  await p.waitForTimeout(1800);

  const after = await badges();
  assert.ok(after.some((b) => /Note/.test(b.text)), 'the restored note shows on its row, so a person can see it came back (' +
    JSON.stringify(after) + ')');
  const titled = after.find((b) => /Note/.test(b.text));
  assert.match(titled.title, /has a note/, 'and the mark says what it means (' + JSON.stringify(titled) + ')');
  console.log('OK the note mark is on the row before the backup and again after the import, with its meaning');
});
