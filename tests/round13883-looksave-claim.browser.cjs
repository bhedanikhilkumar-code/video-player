// Round 13883 (w11): the "Save the current look" control said the look was saved when the store refused it.
//
// The save handler adds the named look to prefs.looks301, calls savePrefs() without reading the result, repaints and says
// "Look saved: Night look". With the store refusing, the line claims the look while the store keeps none, the row paints
// none and a reload shows none. This guard drives the real chip, the app's own name prompt and its own Save button.
// GUARD-BUDGET: 90 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

(async () => {
  await harness(async ({ p, boot }) => {
    const fresh = async () => {
      await boot(); await p.waitForTimeout(900);
      await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); });
      await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForTimeout(1600);
    };
    const save = (nm) => p.evaluate(async (name) => {
      const norm = (x) => String(x).replace(/[\u200b-\u200f\u2060\ufeff]/g, '').replace(/\s+/g, ' ').trim();
      window.__n = [];
      const t = document.getElementById('vpToast');
      if (t) new MutationObserver(() => { const x = (t.textContent || '').trim(); if (x) window.__n.push(norm(x)); }).observe(t, { childList: true, characterData: true, subtree: true });
      const row = document.getElementById('myLooksRow301');
      if (!row) return 'no looks row';
      let el = row; while (el && el !== document.body) { if (el.hidden) el.hidden = false; if (getComputedStyle(el).display === 'none') el.style.display = ''; el = el.parentElement; }
      const btn = row.querySelector('button.chip');
      if (!btn || btn.offsetParent === null) return 'no save chip';
      const label = (btn.textContent || '').trim();
      btn.click();
      await new Promise((r) => setTimeout(r, 600));
      const inp = document.querySelector('.vp-ask-in');
      if (!inp) return 'no ask input';
      inp.value = name; inp.dispatchEvent(new Event('input', { bubbles: true }));
      const btns = Array.from(document.querySelectorAll('button')).filter((b) => b.offsetParent !== null && /^(ok|save|done|add)$/i.test((b.textContent || '').trim()));
      if (!btns.length) return 'no ok button';
      btns[btns.length - 1].click();
      return 'clicked ' + label;
    }, nm);
    const read = () => p.evaluate(() => ({
      stored: (JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').looks301 || []).map((x) => x.name),
      painted: Array.from(document.querySelectorAll('#myLooksRow301 button.chip')).map((b) => (b.textContent || '').trim()).filter((x) => x && x.charAt(0) !== '+'),
      notes: (window.__n || []).slice(),
    }));

    // passing case
    await fresh();
    const clicked = await save('Night look');
    assert.match(clicked, /^clicked /, 'the save chip is on the page: ' + clicked);
    await p.waitForTimeout(900);
    const ok = await read();
    assert.deepEqual(ok.stored, ['Night look'], 'with storage working the look is saved: ' + JSON.stringify(ok));
    assert.ok(ok.notes.some((n) => /Look saved: Night look/.test(n)), 'the sentence is said when it saved: ' + JSON.stringify(ok.notes));
    assert.deepEqual(ok.painted, ['Night look'], 'the row paints the look it saved: ' + JSON.stringify(ok));

    // refused case
    await fresh();
    await p.evaluate(() => { Storage.prototype.setItem = function () { throw new DOMException('quota', 'QuotaExceededError'); }; });
    const refused = await save('Night look');
    assert.match(refused, /^clicked /, refused);
    await p.waitForTimeout(1400);
    const bad = await read();
    assert.deepEqual(bad.stored, [], 'the store keeps no look: ' + JSON.stringify(bad));
    assert.ok(!bad.notes.some((n) => /Look saved:/.test(n)), 'no sentence may claim a look the store refused; notes: ' + JSON.stringify(bad.notes));
    assert.ok(bad.notes.some((n) => /Could not save: browser storage is full or blocked/.test(n)), 'the refusal is said; notes: ' + JSON.stringify(bad.notes));
    assert.deepEqual(bad.painted, [], 'the row paints the looks the store holds: ' + JSON.stringify(bad));
  });
  console.log('round13883: the look save does not claim a look the store refused');
})().catch((e) => { console.error('round13883 FAIL: ' + (e && e.message)); process.exit(1); });
