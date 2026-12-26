// GUARD-BUDGET: 60 s - one boot, a seeded note on a device file and the notes library card; measured 18 s on this box 2026-12-27
// Round w17: a note on a device file is named by the file, and its row does not open a link that cannot exist.
//
// Measured on main: the Notes library card lists every noted video, and for a note on a device file it printed the store's
// own key - "📝 file:fixture-30s.mp4|94872|1798311261951 - alpha note text" - because titleFor() only knows links and the
// fallback printed the key. Tapping that row filled the link box with "https://youtu.be/file:fixture-30s.mp4|94872|..." and
// asked the player to load a link that cannot exist. The row now names the file, and a file row says what to do instead.
const assert = require('node:assert/strict');
require('./local-fixture.cjs')();
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], later: [], favs: [], hist: [] }));
    localStorage.setItem('vp-notes.v1', JSON.stringify({ 'file:fixture-30s.mp4|94872|1798311261951': 'alpha note text 1:23' }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(900);
  await p.setInputFiles('#lpFile', '/tmp/fixture-30s.mp4');
  await p.evaluate(() => { const el = document.getElementById('lpFile'); if (el) el.dispatchEvent(new Event('change', { bubbles: true })); });
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.currentSrc && v.readyState >= 2; }, null, { timeout: 20000 });
  await p.waitForTimeout(800);

  const card = await p.$('#noteLibCard381');
  assert.ok(card, 'the notes library card did not appear');
  await p.evaluate(() => { const c = document.getElementById('noteLibCard381'); if (c) c.open = true; });
  await p.waitForTimeout(500);
  const row = await p.evaluate(() => {
    const b = [...document.querySelectorAll('#noteLibList381 button')][0];
    if (!b) return null;
    return { text: (b.textContent || '').trim(), label: b.getAttribute('aria-label') || '' };
  });
  console.log('row: ' + JSON.stringify(row));
  assert.ok(row, 'the notes library listed no row for the seeded note');
  assert.ok(/fixture-30s\.mp4/.test(row.text), 'the row does not name the file: ' + JSON.stringify(row.text));
  assert.ok(row.text.indexOf('|') < 0, 'the row still carries the store key\'s size and time: ' + JSON.stringify(row.text));
  assert.ok(!/^📝\s*file:/.test(row.text), 'the row still starts with the store key: ' + JSON.stringify(row.text));
  assert.ok(row.label.indexOf('|') < 0, 'the row\'s own name still carries the store key: ' + JSON.stringify(row.label));

  // pressing a file row must not ask the player for a link that cannot exist
  const before = await p.evaluate(() => ({ link: (document.getElementById('linkInput') || {}).value || '', href: location.href }));
  await p.evaluate(() => { const b = [...document.querySelectorAll('#noteLibList381 button')][0]; if (b) b.click(); });
  await p.waitForTimeout(700);
  const after = await p.evaluate(() => ({ link: (document.getElementById('linkInput') || {}).value || '', href: location.href,
    status: (document.getElementById('noteStatus') || {}).textContent || '' }));
  console.log('before press: ' + JSON.stringify(before));
  console.log('after press: ' + JSON.stringify(after));
  assert.equal(after.link, before.link, 'pressing a device-file note row put a link in the box: ' + JSON.stringify(after.link));
  assert.ok(!/youtu\.be/.test(after.link), 'pressing a device-file note row built a YouTube link: ' + JSON.stringify(after.link));
  assert.ok(/Open this file again/.test(after.status), 'the row did not say what to do with a file note: ' + JSON.stringify(after.status));
  console.log('PASS a device-file note is named by its file and its row opens no link');
});
