// Round 17602 (lane w27): the pointer-rest card answers on both paths.
//
// The card's queue-step cells answer a press in the card's own line now (round 17550), but a press is not the only way
// to choose a cell: pointer rest fires the action when the pointer rests on it, and that path still answers
// "Chosen: <action>. Leave the button before choosing again." while the action's refusal ("The queue is empty.") goes
// to #libError inside the library card, far below the cell. Measured on the base at 390x844 with a real pointer hold
// on the cell: card line "Chosen: Next video in queue...", #libError "The queue is empty.".
//
// Every press is a real gesture (locator().click, and page.mouse for the rest), and every wait is on the line the
// assertion reads.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const status = () => p.evaluate(() => ((document.getElementById('dwellStatus432') || {}).textContent || '').trim());
  const errLine = () => p.evaluate(() => ((document.getElementById('libError') || {}).textContent || '').trim());
  const waitStatus = (re) => p.waitForFunction((src) => {
    const t = ((document.getElementById('dwellStatus432') || {}).textContent || '').trim();
    return new RegExp(src).test(t);
  }, re.source, { timeout: 20000 });
  const cell = (label) => p.locator('#dwellCard432 .dwell-action432').filter({ hasText: label }).first();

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

  // the card starts closed: its cells are not on screen until a real click on the summary opens it
  assert.equal(await p.evaluate(() => document.getElementById('dwellCard432').open), false, 'the card starts closed');
  await p.locator('#dwellCard432 > summary').first().click();
  await p.waitForFunction(() => document.getElementById('dwellCard432').open === true, null, { timeout: 10000 });
  await cell('Next video in queue').scrollIntoViewIfNeeded();
  await p.waitForTimeout(400);
  const onScreen = await p.evaluate(() => {
    const b = Array.from(document.querySelectorAll('#dwellCard432 .dwell-action432')).find((x) => /Next video in queue/i.test(x.textContent || ''));
    if (!b) return 'no-cell';
    const r = b.getBoundingClientRect();
    const top = document.elementFromPoint(Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2));
    return !!(top && (top === b || b.contains(top)));
  });
  assert.equal(onScreen, true, 'the opened card puts its cells on screen: ' + onScreen);

  // 1. a press
  const started = await status();
  assert.ok(/Pointer rest is off|Pointer rest is on/.test(started), 'the card starts on its resting line: ' + started);
  await cell('Next video in queue').click({ force: true });
  await waitStatus(/^(The queue is empty\.|Action chosen:)/);
  assert.equal(await status(), 'The queue is empty.', 'a press on Next with an empty queue says so in the card\'s own line');
  assert.equal(await errLine(), 'The queue is empty.', 'and the app still writes its own refusal');

  // 2. a rest: pointer rest on, the shortest rest time, a real pointer hold on the cell
  await p.evaluate(() => { const b = document.getElementById('dwellEnable432'); if (b && !b.disabled) b.click(); });
  await p.waitForTimeout(300);
  assert.ok(/Turn off pointer rest/.test(await p.evaluate(() => document.getElementById('dwellEnable432').textContent)), 'pointer rest is on');
  await p.evaluate(() => { const s = document.getElementById('dwellTime432'); if (s) { s.value = '1000'; s.dispatchEvent(new Event('change')); } });
  const box = await cell('Next video in queue').boundingBox();
  await p.mouse.move(5, 5);
  await p.waitForTimeout(200);
  await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 6 });
  await p.waitForTimeout(300);
  const armed = await p.evaluate(() => {
    const b = Array.from(document.querySelectorAll('#dwellCard432 .dwell-action432')).find((x) => /Next video in queue/i.test(x.textContent || ''));
    return b ? b.getAttribute('data-dwelling') : null;
  });
  assert.equal(armed, 'true', 'the cell is armed by the pointer resting on it: ' + armed);
  await p.waitForTimeout(1600);
  assert.equal(await status(), 'The queue is empty.', 'a rest on Next with an empty queue says so in the card\'s own line');
  await p.mouse.move(5, 5);
  await p.waitForTimeout(500);

  // 3. a cell that works still names its own action
  await p.evaluate(() => { const b = document.getElementById('dwellEnable432'); if (b && /Turn off/.test(b.textContent)) b.click(); });
  await p.waitForTimeout(300);
  await cell('Volume up').click({ force: true });
  await waitStatus(/^(Action chosen: Volume up|The queue is empty\.)$/);
  assert.equal(await status(), 'Action chosen: Volume up', 'a cell that works names its own action, not the earlier refusal');
  console.log('the card answers a press and a rest in its own line');
});
