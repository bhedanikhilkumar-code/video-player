// Round 9469 (w2): a guard for the class that produced rounds 358 and 9466 - a destructive chip that reads as its
// verb alone ("Clear", "Delete") and a symbol-only chip with no name at all. Both are invisible to a sighted
// reader who can see the row they sit in, and both leave a screen-reader user with several identical buttons.
// The app is clean today; this keeps it clean as chips are added, which is how the class came back twice.
const assert = require('node:assert/strict');

const DESTRUCTIVE = /^(Delete|Remove|Clear|Forget|Reset|Discard|Wipe|Empty|Trim|Erase|Purge|Unpin|Cancel)$/i;

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  // a few stores so per-row chips exist
  await p.evaluate(() => {
    localStorage.setItem('vp-notes.v1', JSON.stringify([{ t: 'a note' }]));
    localStorage.setItem('vp-saved-searches.v1', JSON.stringify([{ q: 'lofi', t: 1 }]));
    const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = 'en'; s.langPick360 = true;
    localStorage.setItem('vp-prefs.v1', JSON.stringify(s));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.evaluate(() => {
    document.querySelectorAll('section.collapsible.sec-collapsed').forEach((s) => { const t = s.querySelector('.sec-toggle'); if (t) t.click(); });
    document.querySelectorAll('details:not([open])').forEach((d) => { d.open = true; });
  });
  await p.waitForTimeout(1200);

  const found = await p.evaluate((verbs) => {
    const re = new RegExp(verbs, 'i');
    const out = { destructive: [], symbols: [] };
    document.querySelectorAll('button').forEach((b) => {
      const r = b.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const text = (b.textContent || '').replace(/\s+/g, ' ').trim();
      const aria = b.getAttribute('aria-label');
      const title = b.getAttribute('title');
      if (text && re.test(text)) {
        out.destructive.push({ text: text, aria: aria, title: title, id: b.id || '', h: Math.round(r.height) });
        return;
      }
      // a chip whose whole label is a symbol or an emoji
      if (text && text.length <= 3 && !/[A-Za-z0-9\u0900-\u097F\u0A80-\u0AFF]/.test(text)) {
        out.symbols.push({ text: text, aria: aria, title: title, id: b.id || '' });
      }
    });
    return out;
  }, DESTRUCTIVE.source);

  const bare = found.destructive.filter((d) => !d.aria || d.aria.trim() === d.text.trim());
  assert.deepEqual(bare.map((d) => d.id || d.text), [], 'no destructive chip reads as its verb alone - give these a name that says what they act on');
  const unnamed = found.symbols.filter((s) => !s.aria && !s.title);
  assert.deepEqual(unnamed.map((s) => s.id || s.text), [], 'no symbol-only chip is left without a name');
  const small = found.destructive.filter((d) => d.h < 44);
  assert.deepEqual(small.map((d) => d.id || d.text), [], 'every destructive chip is at least a 44px target');
  assert.ok(found.destructive.length >= 8, 'the sweep still finds the chips it was written for (' + found.destructive.length + ')');

  assert.deepEqual(errors, []);
  console.log('PASS ' + found.destructive.length + ' destructive chips are named and 44px tall, and every symbol chip has a name');
}).catch((e) => { console.error(e); process.exitCode = 1; });
