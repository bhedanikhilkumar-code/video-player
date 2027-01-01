// Round 17435 (w9-notes): the all-playlists text file has one section per playlist the card lists.
//
// The card lists the playlists a person has; the file is what they keep. Round 17370 pinned the file's shape - each
// playlist under its name, numbered rows, a visible separator - and nothing held its section count to the card's row
// count, so a card that lists a playlist the file drops (or the other way round) would go unnoticed.
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const A = 'dQw4w9WgXcQ', B = 'aaaaaaaaaaa';
  await p.evaluate(([A, B]) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [{ id: A, title: 'first video' }, { id: B, title: 'second video' }], favs: [], later: [], hist: []
    }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([
      { name: 'Morning', items: [{ id: A, title: 'first video' }] },
      { name: 'Evening', items: [{ id: B, title: 'second video' }] },
      { name: 'Night', items: [{ id: A, title: 'first video' }, { id: B, title: 'second video' }] }
    ]));
  }, [A, B]);
  await boot();
  await p.waitForTimeout(1500);
  const cardRows = await p.evaluate(() => {
    const l = document.getElementById('plList');
    if (!l) return -1;
    return Array.from(l.querySelectorAll('li, .row, [data-name]')).filter(e => (e.textContent || '').trim().length > 0).length;
  });
  const [download] = await Promise.all([
    p.waitForEvent('download', { timeout: 20000 }),
    p.evaluate(() => { const b = document.getElementById('plAllTxtBtn'); if (!b) throw new Error('no playlists text-file chip'); b.click(); })
  ]);
  const tmp = '/tmp/w9-x4-' + process.pid + '.txt';
  await download.saveAs(tmp);
  const text = fs.readFileSync(tmp, 'utf8');
  try { fs.unlinkSync(tmp); } catch (e) {}
  const sections = text.split('----').map(s => s.trim()).filter(Boolean);
  assert.ok(cardRows >= 3, 'premise: the card lists the three playlists: ' + cardRows);
  assert.equal(sections.length, cardRows, 'the file has one section per playlist the card lists: file ' + sections.length + ' vs card ' + cardRows);
  for (const name of ['Morning', 'Evening', 'Night']) {
    assert.ok(text.indexOf(name) >= 0, 'the section for ' + name + ' is in the file');
  }
  assert.deepEqual(errors, []);
  console.log('PASS the all-playlists text file has one section per playlist the card lists');
}).catch(e => { console.error('FAIL', e && e.message); process.exit(1); });
