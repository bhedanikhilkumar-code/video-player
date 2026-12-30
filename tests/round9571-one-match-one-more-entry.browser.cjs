// Round 9571 (w2): the last two counts that said one as many.
//
// The library's "Copy matches" chip said "1 matches copied" when the search matched one video, and the storage card's
// leftover line said "+ 1 more entries" when exactly nine entries were stored. Both pick the form that fits.
//
// The clipboard write itself is stubbed true here: what is under test is the sentence, not the write.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  async function seed(lib, lang) {
    await p.evaluate(({ lib, lang }) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: lang || 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify(lib));
    }, { lib, lang });
    await boot();
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  }
  const toast = () => p.evaluate(() => ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim());

  // One matching video: "1 match copied".
  await seed({ favs: [{ id: 'dQw4w9WgXcQ', title: 'Alpha lecture' }, { id: 'aaaaaaaaaaa', title: 'Alpha talk' }], later: [], queue: [], hist: [] });
  await p.evaluate(() => {
    window.vpCopySafe = function (text, cb) { cb(true); };
    const s = document.getElementById('libSearch');
    s.value = 'lecture';
    s.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await p.waitForTimeout(500);
  await p.evaluate(() => document.getElementById('libCopyMatchBtn').click());
  await p.waitForTimeout(600);
  const one = await toast();
  assert.ok(/^1 match copied/.test(one), 'one match reads as one, got "' + one + '"');

  // Two matching videos stay plural.
  await p.evaluate(() => {
    window.vpCopySafe = function (text, cb) { cb(true); };
    const t = document.getElementById('vpToast');
    if (t) { t.classList.remove('show'); t.textContent = ''; }
    const s = document.getElementById('libSearch');
    s.value = 'alpha';
    s.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await p.waitForTimeout(500);
  await p.evaluate(() => document.getElementById('libCopyMatchBtn').click());
  await p.waitForTimeout(600);
  const two = await toast();
  assert.ok(/^2 matches copied/.test(two), 'two matches stay plural, got "' + two + '"');

  // Nine stored entries: the leftover line is one entry, and it is the ninth.
  await seed({ favs: [], later: [], queue: [], hist: [] });
  await p.evaluate(() => {
    localStorage.clear();
    for (let i = 1; i <= 9; i++) localStorage.setItem('vp-sweep-' + i + '.v1', 'x'.repeat(i * 40));
    document.getElementById('storageCard298').open = true;
  });
  await p.waitForTimeout(700);
  // Round 11220: the leftover line is the control that opens the rest now, so the sentence under test lives on the
  // button. The intent is unchanged: nine entries read as one, ten read as two.
  const readLine = () => p.evaluate(() => {
    const btn = document.getElementById('storageAll298');
    return { count: localStorage.length, text: (btn ? btn.textContent : '').replace(/\s+/g, ' ').trim() };
  });
  const line = await readLine();
  assert.equal(line.count, 9, 'nine entries are stored');
  assert.ok(/^Show 1 more entry ·/.test(line.text), 'the ninth entry reads as one more entry, got "' + line.text + '"');

  // Ten entries: plural.
  await p.evaluate(() => {
    localStorage.setItem('vp-sweep-10.v1', 'y'.repeat(500));
    document.getElementById('storageCard298').open = false;
    document.getElementById('storageCard298').open = true;
  });
  await p.waitForTimeout(700);
  const line2 = await readLine();
  assert.equal(line2.count, 10, 'ten entries are stored');
  assert.ok(/^Show 2 more entries ·/.test(line2.text), 'ten entries read as two more entries, got "' + line2.text + '"');

  assert.deepEqual(errors, []);
  console.log('PASS one match and one more entry read as one');
}).catch((e) => { console.error(e); process.exitCode = 1; });
