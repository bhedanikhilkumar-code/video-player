// Round 12484 (w15): a history row's Save button says it saved.
//
// The row action's label was a string for every list, so the history row's Save went on saying Save after the video was a
// favourite: the only way to learn whether the press worked was to press it again, which removes it. The label is a
// function of the row now, and a saved row says so.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');

const mkRows = (n, pre, dur) => Array.from({ length: n }, (_, i) => ({ id: (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11), title: 'Video ' + i + ' about a fairly ordinary subject', ts: Date.now() - i * 60000, t: 0, dur: dur || 600 }));

harness(async ({ p, boot }) => {
  await p.evaluate((data) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, histCap395: 200 }));
    localStorage.setItem('vp-library.v1', JSON.stringify(data));
  }, { hist: mkRows(200, 'h', 600), favs: mkRows(10000, 'f'), later: mkRows(50, 'l'), queue: mkRows(50, 'q') });
  await boot();

  const before = await p.evaluate(() => {
    const rows = [...document.querySelectorAll('#histList .lib-item')];
    const lab = (r) => { const b = r && r.querySelector('.lib-act'); return b ? b.textContent : null; };
    return { first: lab(rows[0]), second: lab(rows[1]) };
  });
  const after = await p.evaluate(async () => {
    const rows = [...document.querySelectorAll('#histList .lib-item')];
    const b = rows[0] && rows[0].querySelector('.lib-act');
    if (b) b.click();
    await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
    await new Promise((res) => setTimeout(res, 800));
    const rows2 = [...document.querySelectorAll('#histList .lib-item')];
    const lab = (r) => { const x = r && r.querySelector('.lib-act'); return x ? x.textContent : null; };
    return { first: lab(rows2[0]), second: lab(rows2[1]) };
  });

  assert.ok(/Save/.test(before.first), 'a history row that is not a favourite does not offer Save: ' + JSON.stringify(before.first));
  assert.notStrictEqual(after.first, before.first, 'the saved row still says what it said before the press: ' + JSON.stringify(after.first));
  assert.ok(/Saved/.test(after.first), 'the saved row does not say it is saved: ' + JSON.stringify(after.first));
  assert.strictEqual(after.second, before.second, 'a row that was not pressed changed its label: ' + JSON.stringify(before.second) + ' -> ' + JSON.stringify(after.second));

  console.log('PASS round12484: the row said "' + before.first + '" and says "' + after.first + '" after the press, while an untouched row still says "' + after.second + '"');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
