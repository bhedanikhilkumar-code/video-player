// Round 9477 (w2): the print card appended its stylesheet inside its own paint(), so every repaint added
// another <style id="round9116-print-labels"> to the head - a language switch, a list change, anything that
// repainted the card. Two elements then shared one id, so document.getElementById found whichever came first,
// and the head grew for the life of the tab. The rule is created once now.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const count = () => p.evaluate(() => document.querySelectorAll('[id="round9116-print-labels"]').length);
  const dupIds = () => p.evaluate(() => {
    const seen = {}, dup = [];
    document.querySelectorAll('[id]').forEach((el) => { seen[el.id] = (seen[el.id] || 0) + 1; });
    Object.keys(seen).forEach((id) => { if (seen[id] > 1) dup.push(id + ' x' + seen[id]); });
    return dup;
  });

  await p.evaluate(() => { document.querySelectorAll('section.collapsible.sec-collapsed').forEach((s) => { const t = s.querySelector('.sec-toggle'); if (t) t.click(); }); });
  await p.waitForTimeout(600);
  const first = await count();
  assert.equal(first, 1, 'the print stylesheet exists once after boot (' + first + ')');

  // Repaint the card the way a person does: change the language, twice.
  for (const lang of ['hi', 'gu']) {
    await p.evaluate((l) => {
      const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s));
      window.dispatchEvent(new Event('vp-lang'));
      // The card repaints through the app's own language hooks; run them, which is what a switch does.
      (window.__relang || []).forEach((f) => { try { f(); } catch (e) {} });
    }, lang);
    await p.waitForTimeout(300);
  }
  const after = await count();
  assert.equal(after, 1, 'the print stylesheet is still one element after two repaints (' + after + ')');
  assert.deepEqual(await dupIds(), [], 'no element in the page shares its id with another');

  // And the rule it carries still applies to the card's labels.
  const rule = await p.evaluate(() => {
    const lab = document.querySelector('#prtChecks label');
    return lab ? getComputedStyle(lab).minHeight : null;
  });
  if (rule !== null) assert.equal(rule, '44px', 'the print card labels still get their 44px tap height (' + rule + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the print card carries one stylesheet, and no id in the page is used twice');
}).catch((e) => { console.error(e); process.exitCode = 1; });
