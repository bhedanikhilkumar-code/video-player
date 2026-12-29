// Round 13856 (w11): the share-card style chips said the style they could not save.
//
// The chips set prefs.cardTheme, call savePrefs() without reading the result, repaint and say "Share card style: Sunrise".
// With the store refusing, the toast claims the style while the store keeps midnight, the chip paints midnight and a reload
// shows midnight. This guard drives the real chips in both states.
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
      await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForTimeout(1500);
      await p.evaluate(() => { let el = document.getElementById('cardThemeChips'); while (el && el !== document.body) { if (el.hidden) el.hidden = false; if (getComputedStyle(el).display === 'none') el.style.display = ''; el = el.parentElement; } });
      await p.waitForTimeout(100);
    };
    const click = (v) => p.evaluate((val) => {
      const norm = (x) => String(x).replace(/[\u200b-\u200f\u2060\ufeff]/g, '').replace(/\s+/g, ' ').trim();
      window.__n = [];
      const t = document.getElementById('vpToast');
      if (t) new MutationObserver(() => { const x = (t.textContent || '').trim(); if (x) window.__n.push(norm(x)); }).observe(t, { childList: true, characterData: true, subtree: true });
      const b = document.querySelector('#cardThemeChips button[data-v="' + val + '"]');
      if (!b || b.offsetParent === null) return 'not visible';
      b.click();
      return 'clicked ' + (b.textContent || '').trim();
    }, v);
    const read = () => p.evaluate(() => ({
      stored: JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').cardTheme,
      active: Array.from(document.querySelectorAll('#cardThemeChips button')).filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.dataset.v),
      notes: (window.__n || []).slice(),
    }));

    await fresh();
    const keys = await p.evaluate(() => Array.from(document.querySelectorAll('#cardThemeChips button')).map((b) => b.dataset.v));
    const target = keys.find((k) => k !== 'midnight') || keys[1] || keys[0];
    assert.ok(target && target !== 'midnight', 'a second style exists to pick: ' + JSON.stringify(keys));

    // passing case
    assert.equal(await click(target), 'clicked ' + (await p.evaluate((v) => document.querySelector('#cardThemeChips button[data-v="' + v + '"]').textContent.trim(), target)));
    await p.waitForTimeout(800);
    const ok = await read();
    assert.equal(ok.stored, target, 'with storage working the style is saved: ' + JSON.stringify(ok));
    assert.ok(ok.notes.some((n) => /Share card style:/.test(n)), 'the sentence is said when it saved: ' + JSON.stringify(ok.notes));

    // refused case
    await fresh();
    await p.evaluate(() => { Storage.prototype.setItem = function () { throw new DOMException('quota', 'QuotaExceededError'); }; });
    const clicked = await click(target);
    assert.match(clicked, /^clicked /, clicked);
    await p.waitForTimeout(1200);
    const bad = await read();
    assert.notEqual(bad.stored, target, 'the store keeps its old style: ' + JSON.stringify(bad));
    assert.ok(!bad.notes.some((n) => /Share card style:/.test(n)), 'no sentence may claim a style the store refused; notes: ' + JSON.stringify(bad.notes));
    assert.ok(bad.notes.some((n) => /Could not save: browser storage is full or blocked/.test(n)), 'the refusal is said; notes: ' + JSON.stringify(bad.notes));
    assert.deepEqual(bad.active, ['midnight'], 'the chip painted active is the style the store holds; chips: ' + JSON.stringify(bad.active));
  });
  console.log('round13856: the card-style chip does not claim a style the store refused');
})().catch((e) => { console.error('round13856 FAIL: ' + (e && e.message)); process.exit(1); });
