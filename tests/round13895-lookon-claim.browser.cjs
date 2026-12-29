// Round 13895 (w11): the look chip said the look was on when the store refused it and the page stayed light.
//
// The look chip writes the look's theme and accent, calls savePrefs() without reading the result, repaints and says
// "Look on: Night look". savePrefs() puts prefs back to what the store holds when it refuses, so the repaint draws the old
// colours and the sentence describes a state the page is not in: measured, the page stayed light with no oled class and no
// accent colour while the note said the look was on. This guard drives the real chip in both states.
// GUARD-BUDGET: 90 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

const SEED = { lang: 'en', theme: 'light', accent: 'default', looks301: [{ name: 'Night look', theme: 'midnight', accent: 'custom', accentCustom: '#123456', palette534: '' }] };

(async () => {
  await harness(async ({ p, boot }) => {
    const fresh = async () => {
      await boot(); await p.waitForTimeout(900);
      await p.evaluate((s) => { localStorage.clear(); localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, SEED);
      await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForTimeout(1600);
    };
    const click = () => p.evaluate(() => {
      const norm = (x) => String(x).replace(/[\u200b-\u200f\u2060\ufeff]/g, '').replace(/\s+/g, ' ').trim();
      window.__n = [];
      const t = document.getElementById('vpToast');
      if (t) new MutationObserver(() => { const x = (t.textContent || '').trim(); if (x) window.__n.push(norm(x)); }).observe(t, { childList: true, characterData: true, subtree: true });
      const row = document.getElementById('myLooksRow301');
      if (!row) return 'no looks row';
      let el = row; while (el && el !== document.body) { if (el.hidden) el.hidden = false; if (getComputedStyle(el).display === 'none') el.style.display = ''; el = el.parentElement; }
      const c = Array.from(row.querySelectorAll('button.chip')).find((b) => (b.textContent || '').trim() === 'Night look');
      if (!c || c.offsetParent === null) return 'no look chip';
      c.click();
      return 'clicked ' + c.textContent.trim();
    });
    const read = () => p.evaluate(() => {
      const d = document.documentElement;
      const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      return { theme: pr.theme, accent: pr.accent, dataTheme: d.getAttribute('data-theme'), oled: d.classList.contains('oled'), teal: d.style.getPropertyValue('--teal'), notes: (window.__n || []).slice() };
    });

    // passing case
    await fresh();
    const clicked = await click();
    assert.match(clicked, /^clicked Night look$/, 'the saved look is on the page: ' + clicked);
    await p.waitForTimeout(900);
    const ok = await read();
    assert.equal(ok.theme, 'midnight', 'with storage working the look is saved: ' + JSON.stringify(ok));
    assert.equal(ok.dataTheme, 'dark', 'the page wears the look it saved: ' + JSON.stringify(ok));
    assert.equal(ok.oled, true, 'midnight paints the oled class: ' + JSON.stringify(ok));
    assert.equal(ok.teal, '#123456', 'the look custom colour is on the page: ' + JSON.stringify(ok));
    assert.ok(ok.notes.some((n) => /Look on: Night look/.test(n)), 'the sentence is said when it is on: ' + JSON.stringify(ok.notes));

    // refused case
    await fresh();
    await p.evaluate(() => { Storage.prototype.setItem = function () { throw new DOMException('quota', 'QuotaExceededError'); }; });
    const refused = await click();
    assert.match(refused, /^clicked Night look$/, refused);
    await p.waitForTimeout(1400);
    const bad = await read();
    assert.equal(bad.theme, 'light', 'the store keeps its own theme: ' + JSON.stringify(bad));
    assert.equal(bad.dataTheme, 'light', 'the page stays on the theme the store holds: ' + JSON.stringify(bad));
    assert.equal(bad.oled, false, 'the look class is not painted: ' + JSON.stringify(bad));
    assert.equal(bad.teal, '', 'the look colour is not painted: ' + JSON.stringify(bad));
    assert.ok(!bad.notes.some((n) => /Look on:/.test(n)), 'no sentence may say a look is on when the page is not wearing it; notes: ' + JSON.stringify(bad.notes));
    assert.ok(bad.notes.some((n) => /Could not save: browser storage is full or blocked/.test(n)), 'the refusal is said; notes: ' + JSON.stringify(bad.notes));
  });
  console.log('round13895: the look chip does not say a look is on when the store refused it');
})().catch((e) => { console.error('round13895 FAIL: ' + (e && e.message)); process.exit(1); });
