// Round 10064: a store another tab broke while this page is open says so, instead of reading as empty.
//
// The notes, voice notes and photo notes libraries read their stores through their own readers, and a reader that caught a
// parse error returned an empty map - so the card said "No notes yet. Write one while a video plays." about notes that
// exist. That is the empty reason standing where the damaged one belongs.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-notes.v1', JSON.stringify({ vid00000001: 'note one', vid00000002: 'note two' }));
    localStorage.setItem('vp-vnotes.v1', JSON.stringify({ vid00000003: { d: 'data:audio/webm;base64,AA', s: 12, t: 1700000000000 } }));
    localStorage.setItem('vp-vphotos.v1', JSON.stringify({ vid00000004: { d: 'data:image/png;base64,AA', t: 1700000000000 } }));
  });
  await boot();
  await p.waitForTimeout(1500);
  const before = await p.evaluate(() => ['noteLibList381', 'vnoteLibList380', 'vphotoLibList381'].map((id) => {
    const el = document.getElementById(id);
    return { id, rows: el ? el.children.length : -1, text: el ? el.textContent.replace(/\s+/g, ' ').trim().slice(0, 80) : 'missing' };
  }));
  for (const b of before) assert.ok(b.rows > 0, 'the card draws its rows before the store is broken: ' + JSON.stringify(b));

  // A second tab, the same context: its writes reach the first page as storage events, which is the app's own cross-tab path.
  const other = await c.newPage();
  await other.goto(p.url());
  await other.waitForTimeout(900);
  await other.evaluate(() => {
    localStorage.setItem('vp-notes.v1', '{{{ broken by another tab');
    localStorage.setItem('vp-vnotes.v1', '{{{ broken by another tab');
    localStorage.setItem('vp-vphotos.v1', '{{{ broken by another tab');
  });
  await p.waitForTimeout(1800);

  const after = await p.evaluate(() => {
    const g = (id) => { const el = document.getElementById(id); return el ? el.textContent.replace(/\s+/g, ' ').trim() : 'missing'; };
    return { notes: g('noteLibList381'), vnotes: g('vnoteLibList380'), vphotos: g('vphotoLibList381'),
             copied: localStorage.getItem('vp-corrupt-vp-notes.v1') };
  });
  await other.close();

  assert.ok(after.notes.indexOf('No notes yet') < 0, 'a broken notes store is not reported as nothing saved: ' + JSON.stringify(after.notes));
  assert.ok(after.notes.indexOf('Could not read your saved Notes.') >= 0, 'the notes card names the damage: ' + JSON.stringify(after.notes));
  assert.ok(after.vnotes.indexOf('Could not read your saved Voice notes.') >= 0, 'the voice notes card names the damage: ' + JSON.stringify(after.vnotes));
  assert.ok(after.vphotos.indexOf('Could not read your saved Photo notes.') >= 0, 'the photo notes card names the damage: ' + JSON.stringify(after.vphotos));
  assert.equal(after.copied, '{{{ broken by another tab', 'the broken bytes were kept as a copy');

  assert.deepEqual(errors, []);
  console.log('PASS a store broken while the page is open says so');
}).catch(e => { console.error(e); process.exitCode = 1; });
