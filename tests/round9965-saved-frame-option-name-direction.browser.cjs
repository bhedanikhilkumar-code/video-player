// Round 9965 (worker 17): the saved-frame option in the comparison pickers.
//
// The option's whole text is the name, a separator and the frame's size - "name · 640 × 360" - so round 9212's rule says
// the option stays LTR. What was wrong is the other half of this lane's seam: an option cannot hold a child element, so
// the split the other rows got is not available here, and a Hebrew name inside the string dragged the separator and the
// size into its own run - the dimensions laid out to the LEFT of the name, which is the order a person reads backwards.
//
// The fix is the name's edges: U+2068 FSI before the name and U+2069 PDI after it, so the name is one isolated run that
// lays out right to left while the separator and the size stay in the row's own left-to-right order.
//
// Measured, not asserted by shape: Chrome gives an <option> no box and no text rects (measured on this tree - the option
// rect is 0×0 and a Range over its text returns no rects), so the test takes the exact string the option holds, lays it
// out in a left-to-right span at the same font, and reads where the browser put the name and the size. The order it
// measures is the order the option renders, because it is the same string, the same direction and the same bidi rules.
const assert = require('node:assert/strict');

require('./round445-harness.cjs')(async ({ p, pick, files }) => {
  const NAME = 'שיר ארוך בעברית';
  await p.addStyleTag({ content: 'html{scroll-behavior:auto!important}' });
  await pick(files.slice(0, 1));
  await p.locator('#lpGal285 > summary').click();
  await p.evaluate(async () => {
    for (const colour of ['#d92b36', '#1967d2']) {
      const c = document.createElement('canvas'); c.width = 640; c.height = 360;
      c.getContext('2d').fillStyle = colour; c.getContext('2d').fillRect(0, 0, 640, 360);
      const blob = await new Promise((resolve) => c.toBlob(resolve, 'image/png'));
      await window.__vpFrameGalAdd(blob, 640, 360);
    }
  });
  await p.waitForFunction(() => document.querySelectorAll('#lpGalGrid285 button').length === 2);

  await p.locator('#lpGalGrid285>button').first().click();
  await p.locator('#lpGalName492').fill(NAME);
  await p.locator('#lpGalNameSave492').click();
  await p.waitForFunction(() => /Name saved/.test(document.querySelector('#lpGalView285 form p').textContent));
  await p.locator('#lpGalClose285').click();

  const st = await p.evaluate((NAME) => {
    const sel = document.querySelector('#galCompareA492');
    const opt = [...sel.options].find((o) => o.textContent.includes(NAME));
    if (!opt) return { missing: true, options: [...sel.options].map((o) => o.textContent) };
    const text = opt.textContent;
    // lay the same string out left to right at the select's own font, and read where the browser put each part
    const sp = document.createElement('span');
    sp.dir = 'ltr';
    sp.style.cssText = 'font:' + getComputedStyle(sel).font + ';white-space:pre;position:absolute;left:0;top:0';
    sp.textContent = text;
    document.body.appendChild(sp);
    const node = sp.firstChild;
    const rect = (a, b) => {
      const rg = document.createRange(); rg.setStart(node, a); rg.setEnd(node, b);
      const rs = [...rg.getClientRects()].filter((r) => r.width > 0);
      if (!rs.length) return null;
      return { left: Math.min(...rs.map((r) => r.left)), right: Math.max(...rs.map((r) => r.right)) };
    };
    const at = text.indexOf(NAME);
    const name = rect(at, at + NAME.length);
    const firstChar = rect(at, at + 1);
    const lastChar = rect(at + NAME.length - 1, at + NAME.length);
    const size = rect(text.length - 5, text.length);
    const box = sp.getBoundingClientRect();
    sp.remove();
    return {
      text, at, name, size, firstChar, lastChar, visible: !!(box.width && box.height),
      rowDir: getComputedStyle(sel).direction
    };
  }, NAME);

  assert.ok(!st.missing, 'the comparison picker lists the renamed frame; it lists ' + JSON.stringify(st.options || []));
  assert.equal(st.rowDir, 'ltr', 'the picker itself stays left to right, because the option holds a name and a size');
  assert.ok(st.visible, 'the measured text has a box');
  assert.ok(st.name && st.size, 'the browser laid out both the name and the size');
  assert.ok(st.name.right <= st.size.left + 1, 'the size sits to the right of the name, in the row\'s own order; name ' + JSON.stringify(st.name) + ', size ' + JSON.stringify(st.size));
  assert.ok(st.firstChar && st.lastChar, 'the browser laid out the name character by character');
  assert.ok(st.firstChar.left > st.lastChar.left, 'and lays the name out right to left inside its isolate; first character at ' + st.firstChar.left + ', last at ' + st.lastChar.left);
  assert.equal(st.at, 1, 'the name starts right after the isolate opener, so its edges are isolated; the text is ' + JSON.stringify(st.text));
  assert.equal(st.text.charCodeAt(0), 0x2068, 'the name is opened with U+2068 FSI; the text is ' + JSON.stringify(st.text));
  assert.equal(st.text.charCodeAt(st.at + NAME.length), 0x2069, 'and closed with U+2069 PDI; the text is ' + JSON.stringify(st.text));

  console.log('PASS the saved-frame option isolates the name, so the size stays to its right and the name reads right to left');
}).catch((e) => { console.error(e); process.exitCode = 1; });
