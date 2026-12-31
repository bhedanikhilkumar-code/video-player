// Round 9462 (w2): the Manage app storage card listed every entry by its raw key, so the one place a person
// can delete their own data for good offered rows reading "vp-prefs.v1", "vp-notes.v1", "vp-stats.v1". The
// names the rest of the app uses for those stores (Settings, Notes, Watch stats) live in a map the storage
// check card reads and this card could not see. The name leads now, translated like the other card's rows,
// with the key still beside it for anyone matching a support answer, and an entry with no name reads
// "Other data" the same way the other card words it.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const openCard = async () => {
    await p.evaluate(() => { const d = document.getElementById('storageCard298'); if (d && !d.open) d.open = true; });
    await p.waitForTimeout(400);
  };
  const rows = () => p.evaluate(() => [...document.querySelectorAll('#storageRows298 .row')].map((r) => ({
    text: r.textContent.replace(/\s+/g, ' ').trim(),
    label: (r.querySelector('.label') || {}).textContent || '',
    key: (r.querySelector('code') || {}).textContent || '',
    clear: (r.querySelector('button') || {}).getAttribute ? r.querySelector('button').getAttribute('aria-label') : '',
  })));

  await boot();
  await p.evaluate(() => {
    localStorage.setItem('vp-notes.v1', JSON.stringify([{ t: 'a note that matters' }]));
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 3600, plays: 5, videos: {} }));
    localStorage.setItem('vp-zzz-unknown.v1', 'x'.repeat(400));
    const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = 'en'; s.langPick360 = true;
    localStorage.setItem('vp-prefs.v1', JSON.stringify(s));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await openCard();

  const en = await rows();
  const notes = en.find((r) => r.key === 'vp-notes.v1');
  assert.ok(notes, 'the notes entry is on the card (' + JSON.stringify(en.map((r) => r.key)) + ')');
  assert.equal(notes.label, 'Notes', 'and it is named the way the rest of the app names it (' + notes.label + ')');
  const stats = en.find((r) => r.key === 'vp-stats.v1');
  assert.equal(stats && stats.label, 'Watch stats', 'the watch stats entry is named too');
  const prefsRow = en.find((r) => r.key === 'vp-prefs.v1');
  assert.equal(prefsRow && prefsRow.label, 'Settings', 'and the settings store');
  const unknown = en.find((r) => r.key === 'vp-zzz-unknown.v1');
  assert.equal(unknown && unknown.label, 'Other data', 'an entry with no name says so, as the other card does');
  assert.equal(notes.clear, 'Clear Notes (vp-notes.v1)', 'the clear chip names the entry and its key (' + notes.clear + ')');

  // The name is translated with the rest of the app, not pasted in English.
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = 'hi'; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await openCard();
  const hi = await rows();
  const hiNotes = hi.find((r) => r.key === 'vp-notes.v1');
  const want = await p.evaluate(() => window.T('Notes'));
  assert.ok(hiNotes, 'the notes entry is on the Hindi card');
  assert.equal(hiNotes.label, want, 'the name is the app\'s Hindi word for it (' + hiNotes.label + ' vs ' + want + ')');
  assert.notEqual(hiNotes.label, 'Notes', 'not left in English');

  assert.deepEqual(errors, []);
  console.log('PASS the Manage app storage card names each entry, translated, with the key beside it');
}).catch((e) => { console.error(e); process.exitCode = 1; });
