// Round 9546 (w2): the practice pad accepts the volume keys the shortcut sheet teaches.
//
// The sheet names four keys for volume - "+", "=", "-" and "_" (row " + / - / = / _: volume up / down") - and the pad
// only knew the two arrows. A person who pressed the key the list had just taught them got silence: no answer, no
// "try again", nothing. The aliases now answer the same two questions the arrows do.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.evaluate(() => {
    document.querySelectorAll('.sec-collapsed').forEach((s) => { const t = s.querySelector('.sec-toggle'); if (t) t.click(); });
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
  });
  await p.waitForTimeout(800);

  const question = () => p.evaluate(() => ((document.getElementById('practiceQuestion') || {}).textContent || '').replace(/\s+/g, ' ').trim());
  const feedback = () => p.evaluate(() => ((document.getElementById('practiceFeedback') || {}).textContent || '').replace(/\s+/g, ' ').trim());
  const press = (key, code) => p.evaluate(([k, c]) => {
    const pad = document.getElementById('practicePad');
    pad.dispatchEvent(new KeyboardEvent('keydown', { key: k, code: c, bubbles: true, cancelable: true }));
  }, [key, code]);
  const ANSWER = {
    'Play or pause': ['k', 'KeyK'], 'Back 10 seconds': ['j', 'KeyJ'], 'Forward 10 seconds': ['l', 'KeyL'],
    'Mute or unmute': ['m', 'KeyM'], 'Fullscreen toggle': ['f', 'KeyF'], 'Captions toggle': ['c', 'KeyC'],
    'Volume up': ['ArrowUp', 'ArrowUp'], 'Volume down': ['ArrowDown', 'ArrowDown']
  };
  // Answer the first six questions with the keys the sheet gives them, so the volume questions come up.
  for (let i = 0; i < 6; i++) {
    const act = (await question()).replace('Which shortcut does this? ', '');
    const a = ANSWER[act];
    assert.ok(a, 'the question names an action the pad knows: ' + act);
    await press(a[0], a[1]);
    await p.waitForTimeout(200);
    await p.evaluate(() => document.getElementById('practiceNext').click());
    await p.waitForTimeout(250);
  }
  assert.match(await question(), /Volume up/, 'the seventh question is Volume up');

  // The key the sheet names for volume up, not the arrow.
  await press('+', 'Equal');
  await p.waitForTimeout(400);
  assert.equal(await feedback(), 'Correct. The real player was not changed.', 'the plus key answers Volume up');

  // And the other alias for the same answer.
  await p.evaluate(() => document.getElementById('practiceReset').click());
  await p.waitForTimeout(200);
  for (let i = 0; i < 6; i++) {
    const act = (await question()).replace('Which shortcut does this? ', '');
    const a = ANSWER[act];
    await press(a[0], a[1]);
    await p.waitForTimeout(200);
    await p.evaluate(() => document.getElementById('practiceNext').click());
    await p.waitForTimeout(250);
  }
  await press('=', 'Equal');
  await p.waitForTimeout(400);
  assert.equal(await feedback(), 'Correct. The real player was not changed.', 'the equals key answers Volume up too');

  // Minus is the other volume answer, and the pad says so rather than staying silent.
  await p.evaluate(() => document.getElementById('practiceReset').click());
  await p.waitForTimeout(200);
  for (let i = 0; i < 6; i++) {
    const act = (await question()).replace('Which shortcut does this? ', '');
    const a = ANSWER[act];
    await press(a[0], a[1]);
    await p.waitForTimeout(200);
    await p.evaluate(() => document.getElementById('practiceNext').click());
    await p.waitForTimeout(250);
  }
  await press('-', 'Minus');
  await p.waitForTimeout(400);
  assert.equal(await feedback(), 'Try again. This shortcut is for: Volume down', 'the minus key is answered as Volume down');

  assert.deepEqual(errors, []);
  console.log('PASS the pad takes the volume keys the sheet names');
}).catch((e) => { console.error(e); process.exitCode = 1; });
