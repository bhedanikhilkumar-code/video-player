// Run: node tests/round14221-a-clear-in-one-tab-keeps-the-clear.browser.cjs
// Round 14221 (w19): a clear in one tab keeps the clear. Two tabs on one library share it, and the merge puts back
// rows the store lost because a lost row and a cleared row look the same from the other tab's side - so a save the
// other tab had in flight when the clear was written landed after it and carried the cleared rows back.
//
// What this guard does NOT cover: a row the other tab adds after the clear is its own row and may stay. The promise
// is only that the rows the clear removed do not come back.
const assert = require('node:assert/strict');
const R = __dirname + '/';
require(R + 'round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
  const origin = new URL(p.url()).origin;
  const B = await p.context().newPage();
  await B.goto(origin + '/?tab=b', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await B.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await B.waitForTimeout(800);
  const add = (page, id) => page.evaluate((vid) => {
    const li = document.getElementById('linkInput'), b = document.getElementById('queueBtn');
    if (!li || !b) return 'no control';
    li.value = 'https://youtu.be/' + vid; b.click(); return 'clicked';
  }, id);
  const queue = (page) => page.evaluate(() => {
    const s = localStorage.getItem('vp-library.v1');
    try { return (JSON.parse(s || '{}').queue || []).map((x) => x.id); } catch (e) { return 'unparsable'; }
  });
  assert.equal(await add(p, 'aaaaaaaaaaa'), 'clicked', 'the queue took a row in tab A');
  await p.waitForTimeout(900);
  assert.equal(await add(p, 'bbbbbbbbbbb'), 'clicked', 'the queue took a second row in tab A');
  await p.waitForTimeout(900);
  const before = await queue(p);
  assert.deepEqual(before, ['aaaaaaaaaaa', 'bbbbbbbbbbb'], 'two rows are in the queue before the clear');
  // the clear in A and the other tab's save in the same instant
  const cleared = await p.evaluate(() => {
    const b = document.getElementById('clearQueueBtn');
    if (!b) return 'no clear control';
    b.click(); return 'clicked';
  });
  assert.equal(cleared, 'clicked', 'the queue has a clear control');
  // Round 14035: the clear asks before it clears. Answer it, and add in the other tab in the same instant.
  await p.waitForSelector('#vpAskBg .vp-ask-row .chip', { state: 'visible', timeout: 8000 });
  const answer = p.evaluate(() => {
    const chips = Array.from(document.querySelectorAll('#vpAskBg .vp-ask-row .chip'));
    const ok = chips[chips.length - 1];
    if (!ok) return 'no answer control';
    ok.click(); return ok.textContent.trim();
  });
  const otherAdd = add(B, 'ccccccccccc');
  assert.equal(await answer, 'Clear', 'the clear dialog offers the clear');
  assert.equal(await otherAdd, 'clicked', 'the other tab queued its row in the same instant');
  await p.waitForTimeout(2500);
  const after = await queue(p);
  const inB = await queue(B);
  const problems = [];
  for (const gone of ['aaaaaaaaaaa', 'bbbbbbbbbbb']) {
    if (after.indexOf(gone) !== -1) problems.push('the cleared row ' + gone + ' came back to the store: ' + JSON.stringify(after));
    if (inB.indexOf(gone) !== -1) problems.push('the cleared row ' + gone + ' came back in the other tab: ' + JSON.stringify(inB));
  }
  if (problems.length) {
    console.error('Round 14221: FAIL - a clear in one tab does not keep the clear:\n  ' + problems.join('\n  '));
    process.exit(1);
  }
  console.log('PASS a clear in one tab keeps the clear while the other tab saves in the same instant (store ' + JSON.stringify(after) + ')');
  await B.close();
  process.exit(0);
}).catch((e) => { console.error(e); process.exitCode = 1; });
