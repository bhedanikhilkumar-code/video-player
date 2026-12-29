// Round 13871 (w11): the Simple mode control said the mode was on when the store refused it.
//
// setSimple(on) sets prefs.simpleMode, calls savePrefs() without reading the result, repaints and says "Simple mode on -
// advanced cards hidden. Nothing is deleted." With the store refusing, the line claims the mode while the store keeps no
// simpleMode, the page paints the mode off and a reload shows it off. This guard drives the real control in both states.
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
      await p.evaluate(() => { let el = document.getElementById('simpleModeBtn'); while (el && el !== document.body) { if (el.hidden) el.hidden = false; if (getComputedStyle(el).display === 'none') el.style.display = ''; el = el.parentElement; } });
      await p.waitForTimeout(100);
    };
    const click = () => p.evaluate(() => {
      const norm = (x) => String(x).replace(/[\u200b-\u200f\u2060\ufeff]/g, '').replace(/\s+/g, ' ').trim();
      window.__n = [];
      const t = document.getElementById('vpToast');
      if (t) new MutationObserver(() => { const x = (t.textContent || '').trim(); if (x) window.__n.push(norm(x)); }).observe(t, { childList: true, characterData: true, subtree: true });
      const b = document.getElementById('simpleModeBtn');
      if (!b || b.offsetParent === null) return 'not visible';
      b.click();
      return 'clicked ' + (b.textContent || '').trim().slice(0, 30);
    });
    const read = () => p.evaluate(() => ({
      stored: JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').simpleMode,
      notes: (window.__n || []).slice(),
      simple: /\bsimple-mode\b/.test(document.documentElement.className),
    }));

    await fresh();
    const label = await click();
    assert.match(label, /^clicked /, 'the Simple mode control is on the page: ' + label);
    await p.waitForTimeout(800);
    const ok = await read();
    assert.equal(ok.stored, true, 'with storage working the mode is saved: ' + JSON.stringify(ok));
    assert.ok(ok.notes.some((n) => /Simple mode on/.test(n)), 'the sentence is said when it saved: ' + JSON.stringify(ok.notes));
    assert.equal(ok.simple, true, 'the mode is painted on: ' + JSON.stringify(ok));

    await fresh();
    await p.evaluate(() => { Storage.prototype.setItem = function () { throw new DOMException('quota', 'QuotaExceededError'); }; });
    const clicked = await click();
    assert.match(clicked, /^clicked /, clicked);
    await p.waitForTimeout(1200);
    const bad = await read();
    assert.notEqual(bad.stored, true, 'the store keeps no simpleMode: ' + JSON.stringify(bad));
    assert.ok(!bad.notes.some((n) => /Simple mode on/.test(n)), 'no sentence may claim a mode the store refused; notes: ' + JSON.stringify(bad.notes));
    assert.ok(bad.notes.some((n) => /Could not save: browser storage is full or blocked/.test(n)), 'the refusal is said; notes: ' + JSON.stringify(bad.notes));
    assert.equal(bad.simple, false, 'the page paints the mode the store holds: ' + JSON.stringify(bad));
  });
  console.log('round13871: the Simple mode control does not claim a mode the store refused');
})().catch((e) => { console.error('round13871 FAIL: ' + (e && e.message)); process.exit(1); });
