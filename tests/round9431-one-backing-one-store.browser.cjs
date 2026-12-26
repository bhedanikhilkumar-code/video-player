// Round 9431: the subtitle backing has one store, one vocabulary, and two rows that agree.
//
// The Subtitles panel's row (Shaded / Outline only / Solid black, stored in vp-lp.v1 ccBg) and the own-subtitle look
// row (Frosted / Solid black / Outline only, stored in vp-sublook.v1) set the same backing. Each painted only itself,
// so picking Outline only in one left the other still showing its own answer, with different words for the same choice.
// The panel's words win because they say what a person sees, both rows read and write that one store now, and a choice
// already saved in the old store is carried over rather than lost.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 844 });

  const state = () => p.evaluate(() => {
    const panel = Array.from(document.querySelectorAll('#lpSubBgs .chip')).map((c) => ({ v: c.dataset.value, on: c.classList.contains('active') }));
    const look = Array.from(document.querySelectorAll('#subLookBg503 .chip')).map((c) => ({ v: c.dataset.v, t: (c.textContent || '').trim(), on: c.classList.contains('active') }));
    const on = (list) => (list.filter((x) => x.on).map((x) => x.v));
    const lp = JSON.parse(localStorage.getItem('vp-lp.v1') || '{}') || {};
    return { panelOn: on(panel), lookOn: on(look), lookWords: look.map((x) => x.t), ccBg: lp.ccBg || '', sublook: localStorage.getItem('vp-sublook.v1') };
  });

  // The two rows offer the same three choices in the same words.
  const first = await state();
  assert.deepEqual(first.lookWords, ['Shaded', 'Outline only', 'Solid black'], 'the look row speaks the panel\'s words: ' + JSON.stringify(first.lookWords));
  assert.deepEqual(first.panelOn, [''], 'both start on Shaded: ' + JSON.stringify(first));
  assert.deepEqual(first.lookOn, [''], 'and the look row says so too');

  // Outline only from the panel: the look row follows.
  await p.evaluate(() => { const c = Array.from(document.querySelectorAll('#lpSubBgs .chip')).find((x) => x.dataset.value === 'none'); c.click(); });
  await p.waitForTimeout(400);
  let s2 = await state();
  assert.deepEqual(s2.panelOn, ['none'], 'the panel shows Outline only');
  assert.deepEqual(s2.lookOn, ['none'], 'and so does the look row: ' + JSON.stringify(s2.lookOn));
  assert.equal(s2.ccBg, 'none', 'one store holds the choice');

  // Solid black from the look row: the panel follows, and the old key keeps the colour's record of it.
  await p.evaluate(() => { const c = Array.from(document.querySelectorAll('#subLookBg503 .chip')).find((x) => x.dataset.v === 'solid'); c.click(); });
  await p.waitForTimeout(400);
  s2 = await state();
  assert.deepEqual(s2.panelOn, ['solid'], 'the panel shows Solid black: ' + JSON.stringify(s2.panelOn));
  assert.deepEqual(s2.lookOn, ['solid'], 'and the look row does too');
  assert.equal(s2.sublook, 'w-solid', 'the old key stays truthful for a backup: ' + s2.sublook);

  // A reload keeps both rows on the same answer.
  await boot();
  await p.waitForTimeout(600);
  s2 = await state();
  assert.deepEqual(s2.panelOn, ['solid'], 'after a reload the panel still shows Solid black');
  assert.deepEqual(s2.lookOn, ['solid'], 'and so does the look row');

  // The migration: a choice saved in the old store before this round is carried into the new one, once.
  for (const [old, want] of [['y-clear', 'none'], ['c-solid', 'solid'], ['g-glass', '']]) {
    await p.evaluate((o) => { localStorage.removeItem('vp-lp.v1'); localStorage.setItem('vp-sublook.v1', o); }, old);
    await boot();
    await p.waitForTimeout(700);
    const m = await state();
    assert.equal(m.ccBg, want, 'a saved "' + old + '" becomes "' + want + '" in the one store, got: ' + m.ccBg);
    assert.deepEqual(m.panelOn, [want], 'and the panel shows it: ' + JSON.stringify(m.panelOn));
    assert.deepEqual(m.lookOn, [want], 'and the look row shows it: ' + JSON.stringify(m.lookOn));
    assert.equal(m.sublook, old, 'the old key is left alone: ' + m.sublook);
  }

  console.log('Round 9431: the subtitle backing has one store, one vocabulary, two rows that agree');
  process.exit(0);
});
