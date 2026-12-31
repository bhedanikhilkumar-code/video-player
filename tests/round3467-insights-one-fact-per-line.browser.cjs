// GUARD-BUDGET: 240 s
// Round 17258 (w11): this guard boots the page three times (two languages, then the coarse-pointer pass), and measured on
// the base it finishes in 111 s - under land.py's 120 s default only by luck, so a loaded box called it slow. It declares the
// budget its own work needs instead.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const now = new Date(); const days = {}; for (let i = 0; i < 20; i++) days[dk(new Date(now.getTime() - i * 86400000))] = 1200;
  const run = async (lang, w) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 24000, plays: 12, firstDay: s.first, videos: { a: { secs: 24000, plays: 6, title: 'Alpha video' } }, days: s.days, hours: { 21: 24000 } }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [{ id: 'a', done: true }, { id: 'b', done: false }, { id: 'c', done: false }] }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true }));
    }, { days, lang, first: dk(new Date(now.getTime() - 19 * 86400000)) });
    await p.setViewportSize({ width: w, height: 1200 });
    await boot();
    await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
    await p.waitForTimeout(500);
    return p.evaluate(() => {
      const e = document.getElementById('statsInsight');
      const pieces = [].slice.call(e.querySelectorAll('.vp-ins-piece'));
      const seps = [].slice.call(e.querySelectorAll('.vp-ins-sep'));
      const cs = (el) => getComputedStyle(el).display;
      const tops = pieces.map((s) => Math.round(s.getBoundingClientRect().top));
      return {
        text: e.textContent, hidden: e.hidden,
        pieces: pieces.length, pieceText: pieces.map((s) => s.textContent),
        displays: pieces.map(cs), sepDisplay: seps.length ? cs(seps[0]) : null,
        tops, height: Math.round(e.getBoundingClientRect().height)
      };
    });
  };
  const narrow = await run('hi', 320);
  assert.ok(!narrow.hidden && narrow.text, 'the insights line shows, got ' + JSON.stringify(narrow));
  assert.ok(narrow.pieces >= 2, 'the line is built from its facts, got ' + narrow.pieces);
  assert.ok(narrow.displays.every((d) => d === 'block'), 'each fact is on its own line at 320, got ' + JSON.stringify(narrow.displays));
  assert.equal(narrow.sepDisplay, 'none', 'the separator is hidden when the facts stack');
  const uniq = new Set(narrow.tops);
  assert.equal(uniq.size, narrow.pieces, 'every fact starts its own line, tops ' + JSON.stringify(narrow.tops));
  assert.ok(narrow.height >= narrow.pieces * 20, 'the line is tall enough for one line per fact, got ' + narrow.height);
  assert.ok(/सक्रिय दिन का औसत: 20 मि/.test(narrow.text) && / \u00b7 /.test(narrow.text), 'the text still reads as one sentence with its separators, got "' + narrow.text + '"');
  const wide = await run('hi', 1280);
  assert.ok(wide.displays.every((d) => d === 'inline'), 'wide screens keep the facts on one line, got ' + JSON.stringify(wide.displays));
  assert.notEqual(wide.sepDisplay, 'none', 'the separator shows again on a wide screen');
  assert.ok(Math.max.apply(null, wide.tops) - Math.min.apply(null, wide.tops) <= 24, 'the facts share a line on a wide screen, tops ' + JSON.stringify(wide.tops));
  assert.equal(wide.text, narrow.text, 'the words are the same at both widths');
  const en = await run('en', 320);
  assert.ok(/^Average per active day: /.test(en.text), 'English still reads the same, got "' + en.text + '"');
  assert.ok(en.displays.every((d) => d === 'block'), 'English stacks too');
  // A test that exits 0 and prints nothing cannot be told apart from a stub that did nothing, so it says what it measured.
  console.log('PASS the insights read as ' + narrow.pieces + ' facts and stack at 320px (tops ' + JSON.stringify(narrow.tops)
    + ', ' + narrow.height + 'px tall) and share one line when wide (tops ' + JSON.stringify(wide.tops) + ', ' + wide.height
    + 'px tall), same words at both widths: "' + narrow.text.trim() + '"');
});
