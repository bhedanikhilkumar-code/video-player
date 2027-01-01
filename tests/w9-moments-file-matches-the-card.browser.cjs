// Round 17479 (w9-notes): the moments text file lists the moments the card lists, for the video on screen.
//
// The card lists the moments of the video that is open; the file lists every video's moments. For the open video the
// two must agree - the same times, the same count - or one of them is reading a different store. Round 17362 pinned the
// file's shape; nothing held it to the card.
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const A = 'dQw4w9WgXcQ', B = 'aaaaaaaaaaa';
  await p.evaluate(([A, B]) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: A, title: 'first video' }, { id: B, title: 'second video' }], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-marks.v1', JSON.stringify({ [A]: [{ t: 5 }, { t: 40, name: 'the middle' }], [B]: [{ t: 12, name: 'only one' }] }));
  }, [A, B]);
  await boot();
  await p.waitForSelector('#queueList .lib-open', { timeout: 20000 });
  await p.evaluate(() => { const r = document.querySelector('#queueList .lib-open'); if (r) r.click(); });
  await p.waitForTimeout(1800);
  const cardTimes = await p.evaluate(() => {
    const l = document.getElementById('markList');
    if (!l) return [];
    return Array.from(l.children)
      .filter(e => (e.className || '').split(' ').indexOf('chip') >= 0 && /^\d+:\d\d/.test((e.textContent || '').trim()))
      .map(e => (e.textContent || '').trim())
      .filter(t => !/^\d+:\d\d\s*(?:\u00b7|$)/.test(t) || true)
      .map(t => t.split('\u00b7')[0].trim());
  });
  const [download] = await Promise.all([
    p.waitForEvent('download', { timeout: 20000 }),
    p.evaluate(() => { const b = document.getElementById('markTxtBtn'); if (!b) throw new Error('no moments text-file chip'); b.click(); })
  ]);
  const tmp = '/tmp/w9-x5-' + process.pid + '.txt';
  await download.saveAs(tmp);
  const text = fs.readFileSync(tmp, 'utf8');
  try { fs.unlinkSync(tmp); } catch (e) {}
  // the file separates one video from the next with a blank line, not a ---- row
  const allLines = text.split('\n').map(l => l.trim());
  const linkAt = allLines.indexOf('https://youtu.be/' + A);
  assert.ok(linkAt >= 0, 'the file has a section for the video on screen: ' + JSON.stringify(text.slice(0, 160)));
  const fileLines = [];
  for (let k = linkAt + 1; k < allLines.length && allLines[k] !== ''; k++) fileLines.push(allLines[k]);
  assert.equal(cardTimes.length, 2, 'premise: the card lists the two moments: ' + JSON.stringify(cardTimes));
  assert.equal(fileLines.length, cardTimes.length, 'the file lists as many moments as the card: file ' + fileLines.length + ' vs card ' + cardTimes.length);
  for (const t of cardTimes) {
    assert.ok(fileLines.some(l => l.indexOf(t) === 0), 'the file carries the moment the card shows at ' + t + ': ' + JSON.stringify(fileLines));
  }
  assert.ok(fileLines.some(l => /the middle/.test(l)), 'and the name the card shows with it: ' + JSON.stringify(fileLines));
  assert.deepEqual(errors, []);
  console.log('PASS the moments text file lists the moments the card lists, for the video on screen');
}).catch(e => { console.error('FAIL', e && e.message); process.exit(1); });
