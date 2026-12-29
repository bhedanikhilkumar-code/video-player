// Run: node tests/round14270-a-clear-sticks-for-the-other-lists.browser.cjs
// Round 14270 (w19): the clear that sticks is every list's, not only the queue's. Round 14221 taught the library merge
// that a list this tab emptied is a clear, and its own guard names the queue. This one names the other two lists that
// have a clear control of their own - Watch later and the recent downloads - and holds them to the same promise: after a
// clear in one tab, with the other tab saving in the same instant, the cleared rows do not come back in either tab.
//
// It is not vacuous: run against the tree before 14221 it fails on both lists, which is what makes it worth having.
const assert = require('node:assert/strict');
const R = __dirname + '/';
require(R + 'round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    const row = (id, ts) => ({ id: id, title: '', ts: ts });
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [row('aaaaaaaaaaa'), row('bbbbbbbbbbb')],
      favs: [],
      later: [row('aaaaaaaaaaa'), row('bbbbbbbbbbb')],
      hist: [row('aaaaaaaaaaa', 1798185000000)]
    }));
  });
  await boot();
  const origin = new URL(p.url()).origin;
  const B = await p.context().newPage();
  await B.goto(origin + '/?tab=b', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await B.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await B.waitForTimeout(700);
  const store = (page) => page.evaluate(() => {
    try {
      const o = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
      return { queue: (o.queue || []).map((x) => x.id), later: (o.later || []).map((x) => x.id), hist: (o.hist || []).map((x) => x.id) };
    } catch (e) { return 'unparsable'; }
  });
  const add = (page, id) => page.evaluate((vid) => {
    const li = document.getElementById('linkInput'), b = document.getElementById('queueBtn');
    if (!li || !b) return 'no control';
    li.value = 'https://youtu.be/' + vid; b.click(); return 'clicked';
  }, id);
  const problems = [];
  for (const [btn, list, rows] of [['laterClearBtn', 'later', ['aaaaaaaaaaa', 'bbbbbbbbbbb']], ['clearHistBtn', 'hist', ['aaaaaaaaaaa']]]) {
    const before = (await store(p))[list];
    // the other tab's earlier save can add its own row to the history, so the seeded rows are checked present,
    // not exact - this guard is about the cleared rows, not about what else the list holds
    assert.ok(rows.every((r) => before.indexOf(r) !== -1), 'the ' + list + ' list starts with its rows: ' + JSON.stringify(before));
    const clicked = await p.evaluate((i) => { const b = document.getElementById(i); if (!b) return 'no ' + i; b.click(); return 'clicked'; }, btn);
    assert.equal(clicked, 'clicked', 'the ' + list + ' list has a clear control');
    await p.waitForSelector('#vpAskBg .vp-ask-row .chip', { state: 'visible', timeout: 8000 });
    const answer = p.evaluate(() => {
      const c = Array.from(document.querySelectorAll('#vpAskBg .vp-ask-row .chip'));
      const ok = c[c.length - 1];
      if (!ok) return 'no answer control';
      ok.click(); return ok.textContent.trim();
    });
    const other = add(B, 'ccccccccccc');
    assert.equal(await answer, 'Clear', 'the ' + list + ' clear asks first and the question offers the clear');
    assert.equal(await other, 'clicked', 'the other tab saved in the same instant');
    await p.waitForTimeout(2200);
    const here = (await store(p))[list], there = (await store(B))[list];
    for (const gone of rows) {
      if (here.indexOf(gone) !== -1) problems.push('the cleared ' + list + ' row ' + gone + ' came back in this tab: ' + JSON.stringify(here));
      if (there.indexOf(gone) !== -1) problems.push('the cleared ' + list + ' row ' + gone + ' came back in the other tab: ' + JSON.stringify(there));
    }
  }
  if (problems.length) {
    console.error('Round 14270: FAIL - a clear does not stick for every list:\n  ' + problems.join('\n  '));
    process.exit(1);
  }
  console.log('PASS a clear sticks for Watch later and the recent downloads too, with the other tab saving in the same instant');
  await B.close();
  process.exit(0);
}).catch((e) => { console.error(e); process.exitCode = 1; });
