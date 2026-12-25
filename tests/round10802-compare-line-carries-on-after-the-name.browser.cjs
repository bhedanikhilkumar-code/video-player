const assert = require('node:assert/strict');

// Two device files, one loaded into the player and one compared against it. Both are real decodable clips, because the
// local card refuses a file the browser cannot decode (round 3436); the second differs by one trailing byte so the two
// hashes differ and the comparison reports a difference.
const CLIP = Buffer.from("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", 'base64');
const NAME_A = '\u05e1\u05e8\u05d8\u05d5\u05df \u05e7\u05e6\u05e8.mp4';
const NAME_B = '\u05e1\u05e8\u05d8\u05d5\u05df \u05e9\u05e0\u05d9.mp4';

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  // The player's own file input and its change handler - the app's path, not a stubbed queue.
  await p.evaluate(({ b64, name }) => {
    const bin = atob(b64); const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const inp = document.getElementById('lpFile');
    const dt = new DataTransfer(); dt.items.add(new File([bytes], name, { type: 'video/mp4' }));
    inp.files = dt.files; inp.dispatchEvent(new Event('change', { bubbles: true }));
    const card = document.getElementById('fileIntegrity551'); if (card && 'open' in card) card.open = true;
  }, { b64: CLIP.toString('base64'), name: NAME_A });
  await p.waitForFunction(() => { const b = document.getElementById('fiBuild551'); return b && !b.disabled; }, null, { timeout: 20000 });
  await p.evaluate(() => document.getElementById('fiBuild551').click());
  await p.waitForFunction(() => /SHA-256 ready/.test(document.getElementById('fiStatus551').textContent), null, { timeout: 40000 });

  // The compare input, same way: files set inside the page, then the change the card listens for.
  await p.evaluate(({ b64, name }) => {
    const bin = atob(b64); const bytes = new Uint8Array(bin.length + 1);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    bytes[bin.length] = 65;
    const inp = document.getElementById('fiPick551');
    const dt = new DataTransfer(); dt.items.add(new File([bytes], name, { type: 'video/mp4' }));
    inp.files = dt.files; inp.dispatchEvent(new Event('change', { bubbles: true }));
  }, { b64: CLIP.toString('base64'), name: NAME_B });
  await p.waitForFunction(() => /SHA-256/.test(document.getElementById('fiCompareStatus551').textContent), null, { timeout: 40000 });

  const measure = (text) => p.evaluate(({ text }) => {
    const el = document.getElementById('fiCompareStatus551');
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
    return { text: el.textContent.trim(), rowDir: getComputedStyle(el).direction, name: rects('\u05e1\u05e8\u05d8\u05d5\u05df \u05e9\u05e0\u05d9.mp4'), tail: rects('These files') };
  }, { text });

  const show = (r) => (r ? JSON.stringify(r) : 'missing');
  const before = (x, y) => {
    const end = x[x.length - 1], start = y[0];
    if (start.top > end.bottom - 2) return true;
    return end.top >= start.top - 1 && end.right <= start.left + 1;
  };

  const real = await measure(null);
  assert.equal(real.rowDir, 'ltr', 'the line stays left to right, because it is a sentence');
  assert.ok(real.name && real.tail, 'the line names the compared file and goes on to say what the result means; it reads ' + JSON.stringify(real.text));
  assert.ok(before(real.name, real.tail),
    'the sentence carries on to the right of the file name; name ' + show(real.name) + ', rest ' + show(real.tail));

  // The control: the same element, the same name, with a bare number where the sentence's own words were. That is the
  // shape that tears, and the probe has to see it or the line above proves nothing about this one.
  const control = await measure('Different SHA-256: \u05d4\u05e7\u05dc\u05d8\u05d4 2222.');
  const num = await p.evaluate(() => {
    const el = document.getElementById('fiCompareStatus551');
    const node = el.firstChild;
    const at = el.textContent.indexOf('2222');
    const rg = document.createRange(); rg.setStart(node, at); rg.setEnd(node, at + 4);
    const rs = [...rg.getClientRects()].filter((r) => r.width > 0);
    return rs.length ? { left: Math.round(rs[0].left), top: Math.round(rs[0].top), right: Math.round(rs[0].right), bottom: Math.round(rs[0].bottom) } : null;
  });
  const ctlName = await p.evaluate(() => {
    const el = document.getElementById('fiCompareStatus551');
    const node = el.firstChild;
    const at = el.textContent.indexOf('\u05d4\u05e7\u05dc\u05d8\u05d4');
    const rg = document.createRange(); rg.setStart(node, at); rg.setEnd(node, at + 5);
    const rs = [...rg.getClientRects()].filter((r) => r.width > 0);
    return rs.length ? { left: Math.round(rs[0].left), top: Math.round(rs[0].top), right: Math.round(rs[0].right), bottom: Math.round(rs[0].bottom) } : null;
  });
  assert.ok(control && num && ctlName, 'the control line holds a name and a bare number');
  assert.ok(!before([ctlName], [num]),
    'the control is the fault this test is built to see: a bare number after a name with no Latin tail is pulled to its left; name ' + JSON.stringify(ctlName) + ', number ' + JSON.stringify(num));

  console.log('PASS the compare line carries on to the right of the file name, and the control shows the probe can see it move');
}).catch((e) => { console.error(e.message || e); process.exitCode = 1; });
