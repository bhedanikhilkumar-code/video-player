// Round 17424 (w9-notes): the notes text file, its toast and the library card count the same videos.
//
// Three places say how many videos a save covered: the toast says "(2)", the file has two sections, and the library
// card lists two rows. Each was pinned on its own (rounds 16627, 17365), so nothing caught the case where one of them
// counts something else - the file sections are the store, the toast is the chip's own count, and the card is what the
// person sees. This guard reads all three from one state and holds them equal.
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const A = 'dQw4w9WgXcQ', B = 'aaaaaaaaaaa';
  await p.evaluate(([A, B]) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: A, title: 'first video' }, { id: B, title: 'second video' }], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-notes.v1', JSON.stringify({ [A]: 'the first note', [B]: 'the second note' }));
  }, [A, B]);
  await boot();
  await p.waitForSelector('#queueList .lib-open', { timeout: 20000 });
  await p.evaluate(() => { const r = document.querySelector('#queueList .lib-open'); if (r) r.click(); });
  await p.waitForTimeout(1500);
  const cardRows = await p.evaluate(() => {
    const l = document.getElementById('noteLibList381');
    return l ? Array.from(l.children).filter(e => e.className === 'row').length : -1;
  });
  const [download] = await Promise.all([
    p.waitForEvent('download', { timeout: 20000 }),
    p.evaluate(() => { const b = document.getElementById('noteTxtBtn'); if (!b) throw new Error('no notes text-file chip'); b.click(); })
  ]);
  const tmp = '/tmp/w9-xcheck-' + process.pid + '.txt';
  await download.saveAs(tmp);
  const text = fs.readFileSync(tmp, 'utf8');
  try { fs.unlinkSync(tmp); } catch (e) {}
  const sections = text.split('----').map(s => s.trim()).filter(Boolean).length;
  await p.waitForFunction(() => { const t = document.getElementById('vpToast'); return !!t && t.classList.contains('show') && (t.textContent || '').trim().length > 0; }, null, { timeout: 15000 });
  const toast = await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
  const m = toast.match(/\((\d+)\)/);
  assert.ok(m, 'the toast carries a count: ' + JSON.stringify(toast));
  const toastCount = Number(m[1]);
  assert.equal(cardRows, 2, 'premise: the library card lists the two videos: ' + cardRows);
  assert.equal(sections, cardRows, 'the file has one section per row the card lists: file ' + sections + ' vs card ' + cardRows);
  assert.equal(toastCount, sections, 'the toast counts the sections the file has: toast ' + toastCount + ' vs file ' + sections);
  assert.equal(toastCount, cardRows, 'and the toast counts the rows the card lists: toast ' + toastCount + ' vs card ' + cardRows);
  assert.deepEqual(errors, []);
  console.log('PASS the notes text file, its toast and the library card count the same videos');
}).catch(e => { console.error('FAIL', e && e.message); process.exit(1); });
