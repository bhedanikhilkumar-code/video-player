// Round 7569: with the video up in car mode, the title takes one line, so a small phone keeps its Exit button.
// On a 320x568 phone in Hindi the two-line title pushed Exit 12px past the bottom edge (516..580 of 568).
// With a video up one line is enough to know what is playing, and the controls keep their room.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c,origin }) => {
  // Round 8417 restatement: each control's and the title's own right edge, not the document. documentElement.scrollWidth
  // on this page is always wider than the screen because #featNav is a horizontal scroller and body has overflow-x: clip,
  // so it never described the car stage; the page-level claim belongs to round 8417 and is not repeated here.
  const dump = () => p.evaluate(() => {
    const ov = document.getElementById('vpCar287');
    const title = ov.querySelector('.car-title');
    const tr = title.getBoundingClientRect();
    const items = [];
    ov.querySelectorAll('button, input').forEach((el) => {
      const b = el.getBoundingClientRect();
      if (!b.width || !b.height) return;
      items.push({ id: el.id || el.className, top: Math.round(b.top), bottom: Math.round(b.bottom), left: Math.round(b.left), right: Math.round(b.right), inView: b.top >= 0 && b.bottom <= innerHeight });
    });
    return { vh: innerHeight, vw: innerWidth, titleR: Math.round(tr.right),
      titleLines: Math.round(tr.height / (parseFloat(getComputedStyle(title).lineHeight) || 20)),
      titleClamp: getComputedStyle(title).webkitLineClamp,
      cut: items.filter((i) => !i.inView).map((i) => i.id + ' ' + i.top + '..' + i.bottom),
      cutSide: items.filter((i) => i.left < -0.5 || i.right > innerWidth + 0.5).map((i) => i.id + ' ' + i.left + '..' + i.right) };
  });
  for (const [w, h, lang, tag] of [[320, 568, 'hi', '320 Hindi'], [320, 568, 'gu', '320 Gujarati'], [390, 844, 'hi', '390 Hindi']]) {
    await p.setViewportSize({ width: w, height: h });
    await p.goto(origin + '/?cb=7569', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.evaluate((lang) => { const k = 'vp-prefs.v1'; let o = {}; try { o = JSON.parse(localStorage.getItem(k) || '{}'); } catch (e) {} o.lang = lang; o.langPick360 = true; localStorage.setItem(k, JSON.stringify(o)); }, lang);
    await p.reload();
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(500);
    await p.evaluate(() => document.getElementById('carBtn287').click());
    await p.waitForTimeout(500);
    await p.evaluate(() => {
      document.getElementById('vpCar287').classList.add('car-with-video432');
      document.documentElement.classList.add('car-video432');
      window.__vpCarVideo432 = true; dispatchEvent(new Event('scroll'));
    });
    await p.waitForTimeout(1100);
    const d = await dump();
    assert.ok(d.titleLines <= 1, `the title is one line with the video up at ${tag} (${d.titleLines} lines, clamp ${d.titleClamp})`);
    assert.deepEqual(d.cut, [], `every car-mode control is on screen with the video up at ${tag} (cut off: ${d.cut.join(', ')})`);
    assert.deepEqual(d.cutSide, [], `every car-mode control ends inside the screen at ${tag} (past the edge: ${d.cutSide.join(', ')})`);
    assert.ok(d.titleR <= d.vw, `the car-mode title ends inside the screen at ${tag} (${d.titleR} of ${d.vw})`);
    await p.evaluate(() => document.querySelector('#vpCar287 .car-exit').click());
    await p.waitForTimeout(300);
  }
  console.log('PASS with the video up the car-mode title takes one line and every control stays on screen in Hindi and Gujarati');
});
