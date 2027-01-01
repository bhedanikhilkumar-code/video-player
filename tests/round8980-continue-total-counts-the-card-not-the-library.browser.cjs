// The Continue watching card is the last place a search, a sort and a count meet. The count it prints
// ("Total left: 48 min · 6 videos · done by 8:59 PM") has to be about the rows on the card, not about the
// library: with ten videos in progress it sums the six the card shows, a search that leaves one row hides
// the line rather than leaving a total for rows that are not there, and a search that leaves none collapses
// the card instead of leaving a heading over a gap. Round 8980.
const assert = require('node:assert/strict');

const hist = Array.from({ length: 10 }, (_, i) => ({
  id: ('h' + String(i).padStart(4, '0') + 'abcdefghij').slice(0, 11), title: 'video ' + i, dur: 600, t: 120, ts: Date.now() - i * 60000
}));

require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate((lib) => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 200 }));
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
  }, { queue: [], hist: hist, favs: [], later: [] });
  await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(1500);

  const state = () => p.evaluate(() => {
    const wrap = document.getElementById('continueWrap');
    const ul = document.getElementById('continueList');
    const ct = document.getElementById('contTime');
    const vis = (el) => !!el && el.getBoundingClientRect().height > 0;
    return {
      rows: [...ul.querySelectorAll('li.lib-item')].filter(vis).length,
      total: ct && vis(ct) ? (ct.textContent || '').replace(/\s+/g, ' ').trim() : '',
      cardH: wrap.getBoundingClientRect().height,
      msg: (document.getElementById('libSearchMsg').textContent || '').replace(/\s+/g, ' ').trim()
    };
  });
  const type = async (v) => {
    await p.evaluate((q) => { const s = document.getElementById('libSearch'); s.value = q; s.dispatchEvent(new Event('input', { bubbles: true })); }, v);
    await p.waitForTimeout(600);
  };

  // Ten in progress, six on the card: the line sums the six it shows and says six.
  let s = await state();
  assert.equal(s.rows, 6, 'the card shows its six rows (' + s.rows + ')');
  // Round 8981: the line names both numbers once there are more behind the shelf.
  assert.match(s.total, /Total left: 48 min · 6 of 10 videos/, 'and the total is about those six, and says so (' + s.total + ')');
  assert.doesNotMatch(s.total, /· 10 videos/, 'not a total over the ten in history (' + s.total + ')');

  // A search that leaves one row: the card follows, the total steps aside rather than counting rows that
  // are not on screen.
  await type('video 1');
  s = await state();
  assert.equal(s.rows, 1, 'the search leaves one row on the card (' + s.rows + ')');
  assert.equal(s.total, '', 'and the total line steps aside (' + s.total + ')');
  assert.match(s.msg, /Continue watching 1/, 'while the summary line counts the card row (' + s.msg + ')');

  // A search that leaves none: the card collapses, so no heading sits over a gap.
  await type('zzz');
  s = await state();
  assert.equal(s.rows, 0, 'nothing on the card');
  assert.equal(s.cardH, 0, 'and the card collapses rather than showing an empty box (' + s.cardH + ')');
  assert.equal(s.total, '', 'with no total line left behind (' + s.total + ')');

  // Clearing the search brings back the six rows and the line about them.
  await type('');
  s = await state();
  assert.equal(s.rows, 6, 'the six rows come back (' + s.rows + ')');
  assert.match(s.total, /· 6 of 10 videos/, 'and so does the total about them (' + s.total + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the Continue watching total counts the rows on the card, and steps aside with a search');
}).catch((e) => { console.error(e); process.exitCode = 1; });
