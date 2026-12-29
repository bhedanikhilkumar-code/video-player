// Round 9212 (worker 8): a file name comes from the person's disk, so its direction has to come from the name. Measured
// first at 320x568: the app set no dir anywhere (no dir attribute in the page or any bundle, no unicode-bidi, no
// direction: rtl), so a Hebrew or Arabic name rendered its characters in the right order inside an LTR paragraph - the
// name started at the left edge and its extension stranded at the left of the last line. dir="auto" on the element that
// holds the name makes the browser take the direction from the name's first strong character, and text-align: start
// then follows it. The row's own children keep their places: the index stays left of the name and the row keeps its
// height.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, c, boot, pick, bytes }) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Page.enable');
  await p.setViewportSize({ width: 320, height: 568 });
  const HEBREW = 'זהו שם קובץ ארוך מאוד שנמשך מעבר לרוחב השורה.mp4';
  const ARABIC = 'محاضرة عن الفيزياء.mp4';
  const LATIN = 'Opening.mp4';
  const MIXED = 'محاضرة Introduction عن الفيزياء.mp4'; // arabic first, a latin word inside it
  await boot(); await p.waitForTimeout(400);
  await pick([HEBREW, ARABIC, LATIN, MIXED].map((name) => ({ name, mimeType: 'video/mp4', buffer: bytes })));
  await p.waitForTimeout(1500);
  const rows = await p.evaluate(() => {
    const out = [];
    for (const el of document.querySelectorAll('#lpQueue .file-name, .lp-filequeue .file-name')) {
      const r = el.getBoundingClientRect();
      if (r.width < 4) continue;
      const cs = getComputedStyle(el);
      const row = el.closest('li,div');
      const num = row ? row.querySelector('.file-number') : null;
      const rr = row ? row.getBoundingClientRect() : null;
      const nr = num ? num.getBoundingClientRect() : null;
      out.push({ text: el.textContent.trim(), dirAttr: el.getAttribute('dir'), direction: cs.direction, textAlign: cs.textAlign,
        w: Math.round(r.width), h: Math.round(r.height), truncated: el.scrollWidth > el.clientWidth + 1,
        numberLeft: nr ? Math.round(nr.left) : null, nameLeft: Math.round(r.left), rowH: rr ? Math.round(rr.height) : null,
        nameInsideRow: rr ? (r.left >= rr.left - 1 && r.right <= rr.right + 1) : null });
    }
    const ph = document.getElementById('phText');
    return { rows: out, phText: ph ? { dirAttr: ph.getAttribute('dir'), direction: getComputedStyle(ph).direction, text: ph.textContent.trim().slice(0, 30) } : null };
  });
  assert.ok(rows.rows.length >= 4, 'all four file rows are in the list (' + rows.rows.length + ')');
  const byText = (needle) => rows.rows.find((r) => r.text.includes(needle));
  const heb = byText('שלום') || byText('זהו');
  const ara = byText('محاضرة');
  const lat = byText('Opening');
  const mix = byText('Introduction');
  for (const [name, row] of [['hebrew', heb], ['arabic', ara], ['latin', lat], ['mixed', mix]]) {
    assert.ok(row, 'the ' + name + ' row is there');
    assert.equal(row.dirAttr, 'auto', 'the ' + name + ' row takes its direction from the name (dir=' + row.dirAttr + ')');
  }
  assert.equal(heb.direction, 'rtl', 'the hebrew name reads right to left (direction ' + heb.direction + ')');
  assert.equal(ara.direction, 'rtl', 'the arabic name reads right to left (direction ' + ara.direction + ')');
  assert.equal(lat.direction, 'ltr', 'the latin name still reads left to right (direction ' + lat.direction + ')');
  assert.equal(mix.direction, 'rtl', 'the mixed name follows its first strong character, which is the arabic (direction ' + mix.direction + ')');
  // inside that right-to-left line the latin word keeps its own left-to-right order: first character left of the last
  const run = await p.evaluate(() => {
    const el = [...document.querySelectorAll('.file-name')].find((e) => e.textContent.includes('Introduction'));
    if (!el || !el.firstChild || el.firstChild.nodeType !== 3) return null;
    const t = el.firstChild, s2 = t.nodeValue, i = s2.indexOf('Introduction');
    const rect = (a3, b3) => { const r = document.createRange(); r.setStart(t, a3); r.setEnd(t, b3); const rs = r.getClientRects(); return rs.length ? rs[0] : null; };
    const f = rect(i, i + 1), l = rect(i + 11, i + 12);
    return f && l ? { firstLeft: Math.round(f.left), lastLeft: Math.round(l.left), sameLine: Math.abs(f.top - l.top) < 2 } : null;
  });
  assert.ok(run && run.sameLine && run.firstLeft < run.lastLeft,
    'the latin word inside the arabic name still reads left to right (first char at ' + (run && run.firstLeft) + ', last at ' + (run && run.lastLeft) + ')');
  // text-align: start follows the direction, so an RTL name is not pinned to the left edge
  assert.ok(['start', 'right'].includes(heb.textAlign), 'the hebrew row aligns to its own start (' + heb.textAlign + ')');
  assert.ok(['start', 'left'].includes(lat.textAlign), 'the latin row aligns to its own start (' + lat.textAlign + ')');
  // the row's other children keep their places, and nothing is cut
  for (const row of rows.rows) {
    assert.ok(row.nameInsideRow === true, 'the name stays inside its row (' + row.text.slice(0, 18) + ')');
    assert.ok(row.numberLeft !== null && row.numberLeft < row.nameLeft, 'the index stays left of the name (' + row.numberLeft + ' < ' + row.nameLeft + ')');
    assert.ok(!row.truncated, 'the name is not cut (' + row.text.slice(0, 18) + ', ' + row.w + ' wide)');
  }
  if (rows.phText) assert.equal(rows.phText.dirAttr, 'auto', 'the dock line takes its direction from the name it leads with (dir=' + rows.phText.dirAttr + ')');
  // the dock line shortens a long name; it has to cut between characters, not inside one
  const unpaired = (s2) => { let n = 0; for (let i = 0; i < s2.length; i++) { const c = s2.charCodeAt(i); if (c >= 0xD800 && c <= 0xDBFF) { const d = s2.charCodeAt(i + 1); if (d >= 0xDC00 && d <= 0xDFFF) i++; else n++; } else if (c >= 0xDC00 && c <= 0xDFFF) n++; } return n; };
  const dockFor = async (name) => {
    await pick([{ name, mimeType: 'video/mp4', buffer: bytes }]);
    await p.waitForFunction((n) => { const el = document.getElementById('phText'); return el && el.title === n; }, name, { timeout: 8000 });
    return p.evaluate(() => { const el = document.getElementById('phText'); return { text: el.textContent, direction: getComputedStyle(el).direction }; });
  };
  const EMOJI = 'A'.repeat(23) + '\u{1F3AC}' + 'B'.repeat(20) + '.mp4';   // the emoji straddles the 24th character
  const em = await dockFor(EMOJI);
  assert.ok(em.text.includes('\u2026'), 'a long name is shortened in the dock line ("' + em.text + '")');
  assert.equal(unpaired(em.text), 0, 'the cut does not halve the emoji (no unpaired surrogate in "' + em.text + '")');
  assert.ok(em.text.includes('\u{1F3AC}'), 'the emoji at the cut survives whole ("' + em.text + '")');
  const MARK = 'A'.repeat(33) + 'e\u0301' + 'B'.repeat(9) + '.mp4';        // the mark is the first character of the tail
  const mk = await dockFor(MARK);
  assert.ok(!/[\u0300-\u036F]/.test(mk.text), 'no combining mark is left without its letter ("' + mk.text + '")');
  console.log('PASS a name in its own script reads in its own direction, and the row keeps its shape');
  for (const r of rows.rows) console.log('  ' + r.direction + ' ' + r.textAlign.padEnd(5) + ' ' + String(r.w).padStart(3) + 'x' + String(r.h).padStart(2) + ' index at ' + r.numberLeft + ', name at ' + r.nameLeft + '  ' + r.text.slice(0, 26));
  if (rows.phText) console.log('  dock line: dir=' + rows.phText.dirAttr + ' ' + rows.phText.direction + ' "' + rows.phText.text + '"');
});
