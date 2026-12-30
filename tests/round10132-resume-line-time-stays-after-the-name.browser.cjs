const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const NAME = 'שיר בעברית';
  await p.evaluate((NAME) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-resume.v1', JSON.stringify({ id: 'vid00000001', title: NAME, t: 139, dur: 600 }));
  }, NAME);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForFunction(() => { const el = document.getElementById('resumeText'); return el && el.textContent.trim().length > 5 && !document.getElementById('resumeBox').hidden; }, null, { timeout: 15000 });

  const measure = (text) => p.evaluate(({ NAME, text }) => {
    const el = document.getElementById('resumeText');
    if (text != null) el.textContent = text;
    const node = el.firstChild;
    const rects = (str) => {
      const at = el.textContent.indexOf(str);
      if (at < 0) return null;
      const rg = document.createRange(); rg.setStart(node, at); rg.setEnd(node, at + str.length);
      const rs = [...rg.getClientRects()].filter((r) => r.width > 0);
      if (!rs.length) return null;
      return rs.map((r) => ({ left: Math.round(r.left), top: Math.round(r.top), right: Math.round(r.right), bottom: Math.round(r.bottom) }));
    };
    return { text: el.textContent.trim(), rowDir: getComputedStyle(el).direction, name: rects(NAME), time: rects('2:19') };
  }, { NAME, text });

  const show = (r) => (r ? JSON.stringify(r) : 'missing');
  const before = (x, y) => {
    const end = x[x.length - 1], start = y[0];
    if (start.top > end.bottom - 2) return true;
    return end.top >= start.top - 1 && end.right <= start.left + 1;
  };

  const real = await measure(null);
  assert.equal(real.rowDir, 'ltr', 'the line stays left to right, because it is a sentence');
  assert.ok(real.name && real.time, 'the line names the video and the point it stopped at; it reads ' + JSON.stringify(real.text));
  assert.ok(before(real.name, real.time),
    'the saved point reads after the name, because the word between them is left-to-right text and holds the run; name ' + show(real.name) + ', time ' + show(real.time));

  // The control: the same element, the same font and the same name, with the left-to-right word taken out of the tail.
  // If the probe cannot see the time move here, the line above proves nothing.
  const control = await measure('Continue where you left off: ' + NAME + ' 2:19');
  assert.ok(control.name && control.time, 'the control line holds the same two pieces');
  assert.ok(!before(control.name, control.time),
    'the control is the fault this test is built to see: with the word gone, the time is pulled to the left of the name; name ' + show(control.name) + ', time ' + show(control.time));

  console.log('PASS the resume line keeps the saved point after the name, and the control shows the probe can see it move');
}).catch((e) => { console.error(e.message || e); process.exitCode = 1; });
