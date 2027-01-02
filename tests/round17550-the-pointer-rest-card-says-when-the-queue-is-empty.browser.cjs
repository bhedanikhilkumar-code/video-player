// Round 17550 (lane w27, player dock): the pointer-rest card says when the queue is empty.
//
// Measured on the base with a YouTube video loaded and the queue empty: the card's "Next video in queue" and
// "Previous video in queue" cells are drawn enabled, and pressing one leaves the card's own line saying
// "Action chosen: Next video in queue" while nothing runs. The app's refusal, "The queue is empty.", is written to
// #libError inside the library card, which at 390x844 sat at y=42055 with the page at scrollY 0 - far below the cell
// that was pressed. The dock's step chip relays the same sentence into its own line (round 15201).
//
// Every press is a real gesture (locator().click sends the pointer events a person sends) and every wait is on the
// line the assertion reads, so a slow box gives the same answer.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const status = () => p.evaluate(() => ((document.getElementById('dwellStatus432') || {}).textContent || '').trim());
  const waitStatus = (re) => p.waitForFunction((src) => {
    const t = ((document.getElementById('dwellStatus432') || {}).textContent || '').trim();
    return new RegExp(src).test(t);
  }, re.source, { timeout: 15000 });
  const press = async (label) => {
    const cell = p.locator('#dwellCard432 .dwell-action432').filter({ hasText: label }).first();
    if (await cell.count() === 0) return 'no-cell';
    if (await cell.isDisabled()) return 'disabled';
    await cell.click({ force: true });
    return 'clicked';
  };
  const errLine = () => p.evaluate(() => {
    const e = document.getElementById('libError');
    return { text: ((e || {}).textContent || '').trim(), hidden: (e || {}).hidden };
  });

  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-lang-offer.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [], playlists: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(1500);
  await p.evaluate(() => {
    document.getElementById('linkInput').value = 'https://www.youtube.com/watch?v=aaaaaaaaaaa';
    document.getElementById('loadBtn').click();
  });
  await p.waitForTimeout(2600);

  // The card is a <details> and starts closed: its cells are not on screen until it is opened. A real click on the
  // summary opens it, and only then is a press on a cell a press a person can make.
  assert.equal(await p.evaluate(() => document.getElementById('dwellCard432').open), false, 'the card starts closed');
  await p.locator('#dwellCard432 > summary').first().click();
  await p.waitForFunction(() => document.getElementById('dwellCard432').open === true, null, { timeout: 10000 });
  await p.locator('#dwellCard432 .dwell-action432').filter({ hasText: 'Next video in queue' }).first().scrollIntoViewIfNeeded();
  await p.waitForTimeout(400);
  const onScreen = await p.evaluate(() => {
    const cell = Array.from(document.querySelectorAll('#dwellCard432 .dwell-action432')).find((b) => /Next video in queue/i.test(b.textContent || ''));
    if (!cell) return 'no-cell';
    const r = cell.getBoundingClientRect();
    const top = document.elementFromPoint(Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2));
    return !!(top && (top === cell || cell.contains(top)));
  });
  assert.equal(onScreen, true, 'the opened card puts its cells on screen: ' + onScreen);

  const started = await status();
  assert.ok(/Pointer rest is off|Pointer rest is on/.test(started), 'the card starts on its resting line: ' + started);

  assert.equal(await press('Next video in queue'), 'clicked', 'the card offers Next video in queue with an empty queue');
  await waitStatus(/^(The queue is empty\.|Action chosen:)/);
  assert.equal(await status(), 'The queue is empty.', 'pressing Next on an empty queue says so in the card\'s own line');
  const err1 = await errLine();
  assert.equal(err1.text, 'The queue is empty.', 'and the app still writes its own refusal: ' + JSON.stringify(err1));

  assert.equal(await press('Previous video in queue'), 'clicked', 'the card offers Previous video in queue with an empty queue');
  await waitStatus(/^(The queue is empty\.|Action chosen:)/);
  assert.equal(await status(), 'The queue is empty.', 'pressing Previous after Next still says the queue is empty');

  assert.equal(await press('Volume up'), 'clicked', 'the card offers Volume up');
  await waitStatus(/^(Action chosen: Volume up|The queue is empty\.)$/);
  assert.equal(await status(), 'Action chosen: Volume up', 'a cell that works names its own action, not the earlier refusal');
  console.log('the card answers each press in its own line: ' + JSON.stringify(await status()));
});
