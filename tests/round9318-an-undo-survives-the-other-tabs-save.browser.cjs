// Round 9318: an Undo still reaches its playlist after another tab has saved.
//
// The cross-tab listener merged the other tab's list in and then refilled playlists from the merge's own copies, so
// every playlist object this tab's cards and Undo closures held became detached mid-session. Pressing Undo after the
// other tab saved then edited a detached copy: the note said "Playlist restored" and nothing changed - the same silent
// no-op round 9316 fixed on the save path. The objects are kept and updated in place here too.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Lesson', items: [
      { id: 'fff00000001', title: 'c' }, { id: 'fff00000002', title: 'a' }, { id: 'fff00000003', title: 'b' }
    ] }]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);

  const storedA = () => p.evaluate(() => (JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]').map(pl => ({ name: pl.name, ids: (pl.items || []).map(x => x.id) }))));
  const coverA = () => p.evaluate(() => { const im = document.querySelector('#plList .pl-item .pl-cover img'); return im ? im.getAttribute('src').split('/vi/')[1].split('/')[0] : 'none'; });

  // This tab reverses its playlist, so an Undo is on screen holding this tab's playlist object.
  await p.evaluate(async () => {
    const chips = () => Array.prototype.slice.call(document.querySelectorAll('#plList .pl-acts button'));
    chips().filter(b => /^More/.test((b.textContent || '').trim()))[0].click();
    await new Promise(r => setTimeout(r, 300));
    chips().filter(x => (x.textContent || '').trim() === 'Reverse order')[0].click();
  });
  await p.waitForTimeout(700);
  assert.deepEqual((await storedA())[0].ids, ['fff00000003', 'fff00000002', 'fff00000001'], 'this tab reversed its playlist');

  // The other tab saves the same store: a second playlist appears, which fires this tab's storage listener.
  const B = await c.newPage();
  B.on('pageerror', e => errors.push('B: ' + e.message));
  await B.goto(await p.evaluate(() => location.href), { waitUntil: 'domcontentloaded', timeout: 60000 });
  await B.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await B.evaluate(() => {
    const all = JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]');
    all.push({ name: 'From the other tab', items: [{ id: 'fff00000009', title: 'z' }] });
    localStorage.setItem('vp-playlists.v1', JSON.stringify(all));
  });
  await p.waitForFunction(() => /From the other tab/.test(document.querySelector('#plList') ? document.querySelector('#plList').textContent : ''), null, { timeout: 15000 });

  // The Undo pressed now must reach the playlist the card shows, not a copy the merge left behind.
  await p.evaluate(() => { const u = document.querySelector('#vpToast .vp-undo'); if (u) u.click(); });
  await p.waitForTimeout(900);
  const after = await storedA();
  const lesson = after.filter(pl => pl.name === 'Lesson')[0] || { ids: [] };
  assert.deepEqual(lesson.ids, ['fff00000001', 'fff00000002', 'fff00000003'], 'the Undo reached the playlist the other tab had just merged past: ' + JSON.stringify(after));
  assert.equal(await coverA(), 'fff00000001', 'and the card shows the saved order again');
  assert.ok(after.some(pl => pl.name === 'From the other tab'), 'the other tab\'s playlist is still there: ' + JSON.stringify(after.map(pl => pl.name)));

  assert.deepEqual(errors, []);
  console.log('PASS an Undo still reaches its playlist after another tab saved');
}).catch(e => { console.error(e); process.exitCode = 1; });
