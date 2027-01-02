// Round 17581 (lane w30): a language pack's translations reach the screen instead of being wiped by the app's own null rows.
//
// Measured on the deployed page (head c7215a63, Hindi, pack loaded): 315 rows the pack translates are served as English by
// T(). The shipped build carries every translated row as null (scripts/split-languages.mjs moves the two other languages out
// of the bundle at build time), the pack fills the table at load, and then the app's own registrations write null back over
// it - late modules once, paint functions on every repaint. Two of them are the composed hours line: "each" (pack: प्रत्येक)
// and "hours cover all your history" (pack: घंटे पूरी हिस्ट्री के हैं), so a Hindi reader reads
// "सबसे ज़्यादा: सुबह, शाम (50% each) · hours cover all your history".
//
// The repo tree cannot show that shape: its bundle still holds the arrays, so the same registration writes the translation
// back and nothing looks wrong (measured: a marker planted in the table is replaced by the real Hindi on repaint). So this
// guard serves the SHIPPED shape - a temp copy of the tree with those rows set to null, exactly what the deploy build does -
// injects a pack of its own, merges it the way the app does (window.__vpNeedLang), runs the app's repaint paths, and holds the
// pack's values to surviving. On the base tree the repaint wipes them; with the fix they stay.
//
// When the tree does carry a real pack (the deployed page), the guard also boots fresh and holds the hours line to the Hindi
// the pack carries. Every pass prints which tree it served and which half ran; nothing is skipped silently.
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const LAUNCH = path.resolve(process.env.VP_TEST_ROOT || process.cwd());
const SHIPPED_ROWS = ['each', 'hours cover all your history'];
const MARKERS = { 'each': 'MARKER each', 'hours cover all your history': 'MARKER hours' };
const HINDI = { each: 'प्रत्येक', hours: 'घंटे पूरी हिस्ट्री के हैं' };

// Build the shipped shape: a copy of the tree with the rows this app translates held as null, the way the deploy build
// leaves them. A row already null stays null. node_modules is linked so the copy resolves the browser the same way.
function shippedTree() {
  // Round 17642 (w17): the raw page comes through the helper (round 9351's rule), not a path built here.
  const html = require('./page-source.cjs').raw(LAUNCH);
  const bundles = [...new Set([...html.matchAll(/app-\d+\.[0-9a-z]+\.js/g)].map((m) => m[0]))];
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp17581-'));
  fs.copyFileSync(path.join(LAUNCH, 'index.html'), path.join(dir, 'index.html'));
  const changed = [];
  for (const b of bundles) {
    const from = path.join(LAUNCH, b);
    if (!fs.existsSync(from)) continue;
    let text = fs.readFileSync(from, 'utf8');
    for (const row of SHIPPED_ROWS) {
      const q = row.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp('("' + q + '"\\s*:\\s*)\\[[^\\]]*\\]', 'g');
      if (re.test(text)) { text = text.replace(re, '$1null'); changed.push(b + ':' + row); }
      else if (new RegExp('"' + q + '"\\s*:\\s*null').test(text)) { changed.push(b + ':' + row + ' (already null)'); }
    }
    fs.writeFileSync(path.join(dir, b), text);
  }
  for (const f of fs.readdirSync(LAUNCH)) {
    if (/^lang-.*\.js$/.test(f)) fs.copyFileSync(path.join(LAUNCH, f), path.join(dir, f));
  }
  fs.cpSync(path.join(LAUNCH, 'tests'), path.join(dir, 'tests'), { recursive: true });
  try { fs.symlinkSync(path.join(LAUNCH, 'node_modules'), path.join(dir, 'node_modules')); } catch (e) {}
  return { dir, changed, bundles };
}

const shipped = shippedTree();
process.env.VP_TEST_ROOT = shipped.dir;
const harness = require('./round538-harness.cjs');

const seed = (p, lang) => p.evaluate((lang) => {
  localStorage.clear();
  localStorage.setItem('vp-tour.v1', '1');
  localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang, lowFxHinted: true, langPick360: true }));
  const d1 = new Date(); d1.setDate(d1.getDate() - 1);
  const k = d1.getFullYear() + '-' + String(d1.getMonth() + 1).padStart(2, '0') + '-' + String(d1.getDate()).padStart(2, '0');
  localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 1810, plays: 7, videos: { dQw4w9WgXcQ: { secs: 1810, plays: 7, title: 'fixture video' } },
    days: { [k]: 1810 }, hours: { '5': 900, '20': 910 }, vday: { [k]: { dQw4w9WgXcQ: { secs: 1810, plays: 7 } } }, hday: { [k]: { '5': 900, '20': 910 } }, firstDay: k }));
  const mk = (n, pre) => { const a = []; for (let i = 0; i < n; i++) a.push({ id: (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11), title: 'Video ' + i, ts: Date.now() - i * 60000, t: 0, dur: 600, done: i % 3 === 0 }); return a; };
  localStorage.setItem('vp-library.v1', JSON.stringify({ queue: mk(3, 'q'), favs: mk(2, 'f'), later: mk(2, 'l'), hist: mk(9, 'h') }));
}, lang);

const repaint = async (p) => {
  await p.evaluate(() => {
    try { (window.__relang || []).slice().forEach((f) => { try { f(); } catch (e) {} }); } catch (e) {}
    try { window.dispatchEvent(new Event('vp-lang-done441')); } catch (e) {}
    try { if (typeof window.__vpApplyLang === 'function') window.__vpApplyLang(true); } catch (e) {}
    try { document.querySelectorAll('details').forEach((d) => { d.open = true; }); } catch (e) {}
  });
  await p.waitForTimeout(1500);
};

const read = (p, keys) => p.evaluate((keys) => {
  const T = window.T || ((x) => x);
  const out = {};
  keys.forEach((k) => { out[k] = T(k); });
  const el = document.getElementById('statsHoursSum');
  out.__line = el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : null;
  return out;
}, keys);

module.exports = harness(async ({ p, boot }) => {
  console.log('TREE shipped shape: ' + shipped.dir + ' | rows held as null: ' + JSON.stringify(shipped.changed));
  assert.ok(shipped.changed.length >= 1, 'premise: the guard could put the tree into the shipped shape (a translated row held as null) - none of the bundles carried these rows: ' + JSON.stringify(shipped.bundles));

  await seed(p, 'hi');
  await boot();
  await p.waitForTimeout(2500);
  const merged = await p.evaluate((markers) => new Promise((res) => {
    window.__vpLangPacks = window.__vpLangPacks || {};
    window.__vpLangPacks.hi = Object.assign({}, markers);
    window.__vpLangPacks.gu = Object.assign({}, markers);
    if (typeof window.__vpNeedLang !== 'function') return res({ ok: false, why: 'no __vpNeedLang on the page' });
    window.__vpNeedLang('hi', (ok) => res({ ok: !!ok, each: (window.T || ((x) => x))('each') }));
  }), MARKERS);
  assert.ok(merged.ok, 'premise: the app merged the pack the guard injected: ' + JSON.stringify(merged));
  assert.strictEqual(merged.each, MARKERS['each'], 'premise: the injected pack reached the table: ' + JSON.stringify(merged));

  await repaint(p);
  const after = await read(p, Object.keys(MARKERS));
  for (const k of Object.keys(MARKERS)) {
    assert.strictEqual(after[k], MARKERS[k], 'a repaint wiped the translation the pack carried for "' + k + '" (T now says '
      + JSON.stringify(after[k]) + ') - a null row was written over a loaded pack value, so that sentence reaches a Hindi reader in English');
  }
  console.log('GREEN half one: the injected pack survived the repaint | line: ' + JSON.stringify(after.__line));

  // Half two: a tree that carries the real pack (the deployed page).
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(3500);
  await repaint(p);
  const real = await read(p, ['each', 'hours cover all your history']);
  const named = await p.evaluate(() => { const m = document.querySelector('meta[name="vp-lang-hi"]'); return !!(m && m.getAttribute('content')); });
  const loaded = await p.evaluate(() => !!(window.__vpLangPacks && window.__vpLangPacks.hi));
  if (!loaded) {
    console.log('GREEN the-packs-translations-reach-the-screen | path=shipped-shape half only | this tree carries no language pack'
      + ' (window.__vpLangPacks.hi never loaded' + (named ? ', although the page names a pack in meta vp-lang-hi' : ' and no meta vp-lang-hi either') + '), so the whole-line half was NOT judged here - it is judged on the'
      + ' deployed page | line on this tree: ' + JSON.stringify(real.__line));
    return;
  }
  assert.strictEqual(real.each, HINDI.each, 'the pack translates "each" but the page still serves ' + JSON.stringify(real.each));
  assert.strictEqual(real['hours cover all your history'], HINDI.hours, 'the pack translates the hours clause but the page still serves ' + JSON.stringify(real['hours cover all your history']));
  assert.ok(String(real.__line || '').indexOf(HINDI.hours) >= 0, 'the hours line does not carry the pack\'s clause: ' + JSON.stringify(real.__line));
  console.log('GREEN the-packs-translations-reach-the-screen | path=shipped-shape + real pack | line: ' + JSON.stringify(real.__line));
});
