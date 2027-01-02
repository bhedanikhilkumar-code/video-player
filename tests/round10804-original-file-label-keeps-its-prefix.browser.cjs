const assert = require('node:assert/strict');

// A saved offline session whose single file is not on this device's shelf. That is the state the repair dialog exists for:
// the row names the file that is missing, and the name is the last thing in the row.
const NAME = '\u05d4\u05e7\u05dc\u05d8\u05d4 \u05d7\u05e1\u05e8\u05d4.mp4';

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate((NAME) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-offline-sessions435.v1', JSON.stringify([
      { key: 'k1', name: 'Session one', files: [{ id: JSON.stringify([NAME, 100, 1]), name: NAME }] }
    ]));
  }, NAME);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  await p.evaluate(() => {
    const card = document.getElementById('offlineSaved435'); if (card && 'open' in card) card.open = true;
    const rows = document.getElementById('offlineSavedRows435');
    const repair = [...rows.querySelectorAll('button')].find((x) => /Repair/i.test(x.textContent));
    if (repair) repair.click();
  });
  await p.waitForFunction(() => { const box = document.getElementById('offlineRepair437'); return box && !box.hidden && document.querySelector('#offlineRepairRows437 li'); }, null, { timeout: 15000 });

  const measure = (text) => p.evaluate(({ NAME, text }) => {
    const li = document.querySelector('#offlineRepairRows437 li');
    const label = li.querySelector('label');
    if (text != null) label.textContent = text;
    const rects = (str) => {
      const at = label.textContent.indexOf(str);
      if (at < 0) return null;
      const rg = document.createRange(); rg.setStart(label.firstChild, at); rg.setEnd(label.firstChild, at + str.length);
      const rs = [...rg.getClientRects()].filter((r) => r.width > 0);
      if (!rs.length) return null;
      return rs.map((r) => ({ left: Math.round(r.left), top: Math.round(r.top), right: Math.round(r.right), bottom: Math.round(r.bottom) }));
    };
    return { text: label.textContent.trim(), dir: getComputedStyle(label).direction, prefix: rects('Original file'), name: rects(NAME), bare: rects('\u05d4\u05e7\u05dc\u05d8\u05d4'), num: rects('2222') };
  }, { NAME, text });

  const show = (r) => (r ? JSON.stringify(r) : 'missing');
  const before = (x, y) => {
    const end = x[x.length - 1], start = y[0];
    if (start.top > end.bottom - 2) return true;
    return end.top >= start.top - 1 && end.right <= start.left + 1;
  };

  const real = await measure(null);
  assert.equal(real.dir, 'ltr', 'the label stays left to right, because it is a sentence');
  assert.ok(real.prefix && real.name, 'the label says what the file is and names it; it reads ' + JSON.stringify(real.text));
  assert.ok(before(real.prefix, real.name),
    'the words read before the file name; words ' + show(real.prefix) + ', name ' + show(real.name));

  // The control: the same label, the same name, with a bare number after it. That is the shape that tears, and the probe
  // has to see it or the line above proves nothing about this one.
  const control = await measure('\u05d4\u05e7\u05dc\u05d8\u05d4 2222');
  assert.ok(control.bare && control.num, 'the control label holds a name with no Latin tail and the number');
  assert.ok(!before(control.bare, control.num),
    'the control is the fault this test is built to see: a bare number after a name with no Latin tail is pulled to its left; name ' + show(control.bare) + ', number ' + show(control.num));

  console.log('PASS the repair row reads its words before the file name, and the control shows the probe can see it move');
}).catch((e) => { console.error(e.message || e); process.exitCode = 1; });
