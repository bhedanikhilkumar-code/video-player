// A language change repaints every line on the page. Most of those lines are live regions, so a reader was read a long
// burst of unrelated status text - queue counts, storage lines, panel hints - and never told the one thing that changed.
// This guard changes the language through the app's own switch and counts what actually reaches a live region: one
// announcement, in the new language, and nothing else speaking over it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  // Some state first, so the repaint has real text to write into the regions it owns.
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.click('#queueBtn');
  await p.waitForTimeout(1200);

  await p.evaluate(() => {
    window.__live = [];
    const region = (n) => { while (n && n !== document.body) { if (n.nodeType === 1 && (n.hasAttribute('aria-live') || n.getAttribute('role') === 'status' || n.getAttribute('role') === 'alert')) return n; n = n.parentElement; } return null; };
    new MutationObserver((muts) => {
      for (const m of muts) {
        const r = region(m.target.nodeType === 1 ? m.target : m.target.parentElement);
        if (!r) continue;
        if ((r.getAttribute('aria-live') || '') === 'off') continue;
        const text = (r.textContent || '').trim().slice(0, 60);
        if (!text) continue;
        window.__live.push({ id: r.id || '(no id)', text: text });
      }
    }).observe(document.body, { subtree: true, childList: true, characterData: true });
  });

  // The header button is the app's own switch: it cycles en -> hi -> gu and repaints through the same path a person uses.
  await p.click('#langBtn');
  await p.waitForFunction(() => document.documentElement.lang === 'hi', null, { timeout: 20000 }).catch(() => null);
  await p.waitForTimeout(1200);

  const got = await p.evaluate(() => window.__live);
  const ids = [...new Set(got.map((g) => g.id))];
  const said = await p.evaluate(() => {
    const el = document.getElementById('langSaid');
    return el ? { text: (el.textContent || '').trim(), role: el.getAttribute('role'), live: el.getAttribute('aria-live') } : null;
  });
  const lang = await p.evaluate(() => document.documentElement.lang);
  assert.equal(lang, 'hi', 'the language changed, got ' + JSON.stringify(lang));
  const others = ids.filter((id) => id !== 'langSaid');
  assert.deepEqual(others, [],
    'nothing else speaks while the page repaints; these did: ' + JSON.stringify(others.slice(0, 12)) + ' (' + others.length + ' regions, ' + got.length + ' writes)');
  assert.ok(said, 'the page has a region for the language change itself');
  assert.equal(said.role, 'status', 'the announcement is a status, not an alarm, got ' + JSON.stringify(said));
  assert.ok(said.text.includes('\u092d\u093e\u0937\u093e') && said.text.includes('\u0939\u093f\u0928\u094d\u0926\u0940'),
    'the change is said in the new language, got ' + JSON.stringify(said.text));
  console.log('said=' + JSON.stringify(said) + ' regions=' + JSON.stringify(ids));
  console.log('PASS a language change says the language, and the repaint behind it stays quiet');
});
