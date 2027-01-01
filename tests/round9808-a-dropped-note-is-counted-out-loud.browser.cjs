// Round 9808 (worker 5): a note that never got its turn must not vanish silently.
//
// The toast queue holds three waiting notes and drops the oldest when a fourth arrives. Measured before this round at
// 390x900, six notes a breath apart showed "A first", "D fourth", "E fifth", "F sixth" - and "B second" and "C third"
// were gone with nothing said about them. The newest note winning is right (feedback for the most recent action is the
// priority); losing the older ones in silence is not.
//
// So the drop is counted and the next note that does show carries the count: "D fourth - 2 earlier updates skipped".
// This holds three things: the count is the truth of how many were dropped, the clause rides the next note only, and it
// is in the person's language rather than always English.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p }) => {
  const watch = () => p.evaluate(() => {
    window.__seen9808 = [];
    new MutationObserver(() => {
      const el = document.getElementById('vpToast');
      const t = el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : '';
      if (t && window.__seen9808[window.__seen9808.length - 1] !== t) window.__seen9808.push(t);
    }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class'] });
  });
  const seen = () => p.evaluate(() => window.__seen9808.slice());
  const fire = (m) => p.evaluate((x) => window.toast(x, 700), m);

  await watch();
  await fire('A first');
  await p.waitForTimeout(120);
  for (const m of ['B second', 'C third', 'D fourth', 'E fifth', 'F sixth']) { await fire(m); await p.waitForTimeout(50); }
  await p.waitForTimeout(8000);
  const list = await seen();
  assert.ok(list.length >= 2, 'premise: notes were shown (' + JSON.stringify(list) + ')');
  const withClause = list.filter((t) => /earlier update/.test(t));
  assert.equal(withClause.length, 1, 'exactly one note says how many were skipped (' + JSON.stringify(list) + ')');
  assert.match(withClause[0], /- 2 earlier updates skipped/, 'and the count is the number that were dropped (' + withClause[0] + ')');
  assert.ok(/D fourth/.test(withClause[0]), 'and it rides the next note that shows, not a note of its own (' + withClause[0] + ')');
  assert.ok(!/earlier update/.test(list[list.length - 1]), 'and the clause is said once, not carried on every later note (' + list[list.length - 1] + ')');

  // The same burst in Hindi must say it in Hindi, not fall back to English.
  await p.evaluate(() => {
    const k = 'vp-prefs.v1', v = JSON.parse(localStorage.getItem(k) || '{}');
    v.lang = 'hi'; localStorage.setItem(k, JSON.stringify(v));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(600);
  await watch();
  await fire('A first');
  await p.waitForTimeout(120);
  for (const m of ['B second', 'C third', 'D fourth', 'E fifth']) { await fire(m); await p.waitForTimeout(50); }
  await p.waitForTimeout(8000);
  const hi = await seen();
  const hiClause = hi.filter((t) => /छूट/.test(t));
  assert.equal(hiClause.length, 1, 'the clause is said in Hindi (' + JSON.stringify(hi) + ')');
  assert.ok(!/earlier update/.test(hiClause[0]), 'and it is not the English words (' + hiClause[0] + ')');

  console.log('ok: a dropped note is counted out loud (' + withClause[0] + '; hindi: ' + hiClause[0] + ')');
});
