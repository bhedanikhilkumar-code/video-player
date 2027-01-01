const assert = require('node:assert/strict');

// Two files: a real decodable clip saved through the app's own offline shelf, and a saved session whose single file is not
// on the shelf. The repair dialog then offers the shelf copy as a replacement for the missing one - the state a person
// with two copies sees, which is the state this row exists for.
const CLIP = Buffer.from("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", 'base64');
const MISSING = '\u05d4\u05e7\u05dc\u05d8\u05d4 \u05d7\u05e1\u05e8\u05d4.mp4';
const HAVE = '\u05d4\u05e2\u05ea\u05e7 \u05de\u05d3\u05e3.mp4';

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate((MISSING) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-offline-sessions435.v1', JSON.stringify([
      { key: 'k1', name: 'Session one', files: [{ id: JSON.stringify([MISSING, 100, 1]), name: MISSING }] }
    ]));
  }, MISSING);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  // The shelf's own save input: the app writes the copy, so the record is exactly what it would write for a real file.
  const saved = await p.evaluate(async ({ b64, HAVE }) => {
    const bin = atob(b64); const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const card = document.getElementById('offlineShelf432'); if (card && 'open' in card) card.open = true;
    const inp = document.getElementById('offlineFiles432');
    const dt = new DataTransfer(); dt.items.add(new File([bytes], HAVE, { type: 'video/mp4' }));
    inp.files = dt.files; inp.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 1500));
    return document.getElementById('offlineStatus432').textContent.trim();
  }, { b64: CLIP.toString('base64'), HAVE });
  assert.match(saved, /Saved: 1/, 'the shelf saved the copy the app will offer as a replacement; it said ' + JSON.stringify(saved));

  const reviewed = await p.evaluate(async ({ HAVE }) => {
    const card = document.getElementById('offlineSaved435'); if (card && 'open' in card) card.open = true;
    const rows = document.getElementById('offlineSavedRows435');
    const repair = [...rows.querySelectorAll('button')].find((x) => /Repair/i.test(x.textContent));
    if (!repair) return { ok: false, why: 'no repair button' };
    repair.click();
    await new Promise((r) => setTimeout(r, 300));
    const sel = document.getElementById('offlineRepairPick437-0');
    if (!sel) return { ok: false, why: 'no replacement select' };
    const opt = [...sel.options].find((o) => o.textContent.includes(HAVE));
    if (!opt) return { ok: false, why: 'the shelf copy is not offered: ' + [...sel.options].map((o) => o.textContent.trim()).join(' | ') };
    sel.value = opt.value; sel.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 200));
    document.getElementById('offlineRepairReview437').click();
    await new Promise((r) => setTimeout(r, 400));
    const li = document.querySelector('#offlineRepairRows437 li');
    return { ok: true, rows: [...li.querySelectorAll('p')].map((x) => x.textContent.trim()) };
  }, { HAVE });
  assert.ok(reviewed.ok, 'the repair dialog offers the shelf copy and reviews it: ' + JSON.stringify(reviewed.why || ''));
  assert.ok(reviewed.rows.some((t) => t.includes('Replacement file') && t.includes(HAVE)), 'the reviewed row says which copy replaces the missing one: ' + JSON.stringify(reviewed.rows));

  const measure = (text) => p.evaluate(({ HAVE, text }) => {
    const li = document.querySelector('#offlineRepairRows437 li');
    const el = [...li.querySelectorAll('p')].find((x) => x.textContent.includes('Replacement file'));
    if (text != null) el.textContent = text;
    const rects = (str) => {
      const at = el.textContent.indexOf(str);
      if (at < 0) return null;
      const rg = document.createRange(); rg.setStart(el.firstChild, at); rg.setEnd(el.firstChild, at + str.length);
      const rs = [...rg.getClientRects()].filter((r) => r.width > 0);
      if (!rs.length) return null;
      return rs.map((r) => ({ left: Math.round(r.left), top: Math.round(r.top), right: Math.round(r.right), bottom: Math.round(r.bottom) }));
    };
    return { text: el.textContent.trim(), dir: getComputedStyle(el).direction, prefix: rects('Replacement file'), name: rects(HAVE), bare: rects('\u05d4\u05e7\u05dc\u05d8\u05d4'), num: rects('2222') };
  }, { HAVE, text });

  const show = (r) => (r ? JSON.stringify(r) : 'missing');
  const before = (x, y) => {
    const end = x[x.length - 1], start = y[0];
    if (start.top > end.bottom - 2) return true;
    return end.top >= start.top - 1 && end.right <= start.left + 1;
  };

  const real = await measure(null);
  assert.equal(real.dir, 'ltr', 'the row stays left to right, because it is a sentence');
  assert.ok(real.prefix && real.name, 'the row says what the copy is and names it; it reads ' + JSON.stringify(real.text));
  assert.ok(before(real.prefix, real.name),
    'the words read before the copy name; words ' + show(real.prefix) + ', name ' + show(real.name));

  // The control: the same row with a bare number after a name that carries no Latin tail. That is the shape that tears,
  // and the probe has to see it or the line above proves nothing about this row.
  const control = await measure('\u05d4\u05e7\u05dc\u05d8\u05d4 2222');
  assert.ok(control.bare && control.num, 'the control row holds a name with no Latin tail and the number');
  assert.ok(!before(control.bare, control.num),
    'the control is the fault this test is built to see: a bare number after such a name is pulled to its left; name ' + show(control.bare) + ', number ' + show(control.num));

  console.log('PASS the repair row names the replacement copy last, and the control shows the probe can see it move');
}).catch((e) => { console.error(e.message || e); process.exitCode = 1; });
