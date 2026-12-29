// GUARD-BUDGET: 150 s - one boot, two notes, one static pass
/* Round 16150 (lane w17): a name inside a sentence is isolated, so an RTL name cannot reorder the words around it. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('./local-fixture.cjs')();
const HEB = 'שיר.mp4';
const ASCII = 'song.mp4';

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 320, height: 900 });
  const now = Date.now();

  const seed = async (name) => {
    await p.evaluate(({ name, now }) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({
        queue: [], favs: [], later: [], qcur: null,
        hist: [{ id: 'dQw4w9WgXcQ', title: name, t: 30, dur: 600, ts: now - 60000 }]
      }));
    }, { name, now });
    await boot();
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(1500);
    await p.evaluate(() => { document.querySelectorAll('details').forEach(d => { d.open = true; }); });
    await p.waitForTimeout(600);
    await p.evaluate(() => {
      const c = document.querySelector('#histList li.lib-item button.chip.lib-act');
      if (c) { c.scrollIntoView({ block: 'center' }); c.click(); }
    });
    await p.waitForTimeout(700);
    return p.evaluate(() => {
      const el = document.querySelector('#vpToast .vp-toast-text3391');
      if (!el) return { missing: true };
      const text = el.textContent || '';
      const node = [...el.childNodes].find(n => n.nodeType === 3 && n.textContent.trim().length > 2);
      let order = null;
      if (node) {
        const t = node.textContent;
        const HEBREW = /[\u0590-\u05FF]/;
        const idx = t.search(HEBREW);
        if (idx > 0) {
          let end = idx; while (end < t.length && HEBREW.test(t[end])) end++;
          const xAt = (i) => { const r = document.createRange(); r.setStart(node, i); r.setEnd(node, Math.min(i + 1, t.length)); return Math.round(r.getBoundingClientRect().left); };
          order = { firstX: xAt(0), hebX: xAt(idx), afterX: end < t.length ? xAt(end) : null, lastX: xAt(t.length - 1) };
        }
      }
      return { text, len: text.length, fsi: text.indexOf('\u2068'), pdi: text.indexOf('\u2069'), order };
    });
  };

  // 1. the helper's three rules
  const unit = await p.evaluate(() => ({
    ascii: window.isoName('song.mp4'),
    rtl: window.isoName('שיר.mp4'),
    isolated: window.isoName('\u2068שיר.mp4\u2069'),
    empty: window.isoName('')
  }));
  assert.equal(unit.ascii, 'song.mp4', 'an ASCII name comes back byte for byte, with no invisible characters');
  assert.equal(unit.rtl, '\u2068שיר.mp4\u2069', 'a name with a right-to-left character is wrapped in FSI ... PDI');
  assert.equal(unit.isolated, '\u2068שיר.mp4\u2069', 'a name that is already isolated is not wrapped twice');
  assert.equal(unit.empty, '', 'an empty value stays empty');

  // 2. a real note with an RTL name keeps its order and carries the name unchanged
  const rtl = await seed(HEB);
  assert.ok(!rtl.missing, 'the note is on screen for the RTL name');
  assert.ok(rtl.text.indexOf(HEB) >= 0, `the RTL name is in the sentence unchanged (${rtl.text.slice(0, 40)})`);
  assert.ok(rtl.order && rtl.order.firstX < rtl.order.hebX, `the sentence starts before the name (${JSON.stringify(rtl.order)})`);
  if (rtl.order && rtl.order.afterX !== null) {
    assert.ok(rtl.order.hebX < rtl.order.afterX, `the text after the name stays after it (${JSON.stringify(rtl.order)})`);
  }

  // 3. an ASCII name: the sentence is exactly what it was, with no invisible characters
  const ascii = await seed(ASCII);
  assert.ok(!ascii.missing, 'the note is on screen for the ASCII name');
  assert.equal(ascii.fsi, -1, 'no FSI is added for an ASCII name');
  assert.equal(ascii.pdi, -1, 'no PDI is added for an ASCII name');
  assert.ok(ascii.text.indexOf(ASCII) >= 0, `the ASCII name is in the sentence unchanged (${ascii.text.slice(0, 40)})`);
  assert.ok(!/[\u2066-\u2069]/.test(ascii.text), 'the ASCII sentence carries no isolation characters at all');

  // 4. static: every {name} replace in the tree goes through isoName
  const root = process.cwd();
  const files = fs.readdirSync(root).filter(f => /^app-\d+\..*\.js$/.test(f) || f === 'index.html');
  const unwrapped = [];
  for (const f of files) {
    const text = fs.readFileSync(path.join(root, f), 'utf8');
    const re = /\.replace\(\s*["']\{name\}["']\s*,(?!\s*isoName\()/g;
    let m;
    while ((m = re.exec(text))) unwrapped.push(f + '@' + m.index);
  }
  assert.deepEqual(unwrapped, [], 'every {name} replace in the tree goes through isoName');

  console.log('ISONAME ' + JSON.stringify({ unit, rtl: { fsi: rtl.fsi, pdi: rtl.pdi, order: rtl.order }, ascii: { fsi: ascii.fsi, text: ascii.text.slice(0, 40) } }).slice(0, 900));
});
