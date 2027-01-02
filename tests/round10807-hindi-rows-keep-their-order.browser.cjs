const assert = require('node:assert/strict');

// Two files: a real decodable clip saved through the app's own offline shelf, and a saved session whose single file is not
// on the shelf. The repair dialog then offers the shelf copy as a replacement for the missing one - the state a person
// with two copies sees, which is the state this row exists for.
const CLIP = Buffer.from("AAAAIGZ0eXBpc29tAAACAGlzb21pc28yYXZjMW1wNDEAAAAIZnJlZQAABCRtZGF0AAACoAYF//+c3EXpvebZSLeWLNgg2SPu73gyNjQgLSBjb3JlIDE2NSAtIEguMjY0L01QRUctNCBBVkMgY29kZWMgLSBDb3B5bGVmdCAyMDAzLTIwMjUgLSBodHRwOi8vd3d3LnZpZGVvbGFuLm9yZy94MjY0Lmh0bWwgLSBvcHRpb25zOiBjYWJhYz0xIHJlZj0zIGRlYmxvY2s9MTowOjAgYW5hbHlzZT0weDM6MHgxMTMgbWU9aGV4IHN1Ym1lPTcgcHN5PTEgcHN5X3JkPTEuMDA6MC4wMCBtaXhlZF9yZWY9MSBtZV9yYW5nZT0xNiBjaHJvbWFfbWU9MSB0cmVsbGlzPTEgOHg4ZGN0PTEgY3FtPTAgZGVhZHpvbmU9MjEsMTEgZmFzdF9wc2tpcD0xIGNocm9tYV9xcF9vZmZzZXQ9LTIgdGhyZWFkcz0xIGxvb2thaGVhZF90aHJlYWRzPTEgc2xpY2VkX3RocmVhZHM9MCBucj0wIGRlY2ltYXRlPTEgaW50ZXJsYWNlZD0wIGJsdXJheV9jb21wYXQ9MCBjb25zdHJhaW5lZF9pbnRyYT0wIGJmcmFtZXM9MyBiX3B5cmFtaWQ9MiBiX2FkYXB0PTEgYl9iaWFzPTAgZGlyZWN0PTEgd2VpZ2h0Yj0xIG9wZW5fZ29wPTAgd2VpZ2h0cD0yIGtleWludD0yNTAga2V5aW50X21pbj0yNSBzY2VuZWN1dD00MCBpbnRyYV9yZWZyZXNoPTAgcmNfbG9va2FoZWFkPTQwIHJjPWNyZiBtYnRyZWU9MSBjcmY9MjMuMCBxY29tcD0wLjYwIHFwbWluPTAgcXBtYXg9NjkgcXBzdGVwPTQgaXBfcmF0aW89MS40MCBhcT0xOjEuMDAAgAAAACBliIQAO//+906/AptUwioDklcK6oO6CtinTyptBo37uQAAAApBmiRsQ7/+qZ00AAAACEGeQniF/wm5AAAACAGeYXRCvww4AAAACAGeY2pCvww5AAAAEEGaaEmoQWiZTAh3//6pnTUAAAAKQZ6GRREsL/8JuQAAAAgBnqV0Qr8MOQAAAAgBnqdqQr8MOAAAABBBmqxJqEFsmUwId//+qZ00AAAACkGeykUVLC//CbkAAAAIAZ7pdEK/DDgAAAAIAZ7rakK/DDgAAAAQQZrwSahBbJlMCG///qePiQAAAApBnw5FFSwv/wm5AAAACAGfLXRCvww5AAAACAGfL2pCvww4AAAAEEGbNEmoQWyZTAhn//6eLfAAAAAKQZ9SRRUsL/8JuQAAAAgBn3F0Qr8MOAAAAAgBn3NqQr8MOAAAABBBm3hJqEFsmUwIV//+OI3BAAAACkGflkUVLC//CbgAAAAIAZ+1dEK/DDkAAAAIAZ+3akK/DDkAAARmbW9vdgAAAGxtdmhkAAAAAAAAAAAAAAAAAAAD6AAAA+gAAQAAAQAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgAAA5B0cmFrAAAAXHRraGQAAAADAAAAAAAAAAAAAAABAAAAAAAAA+gAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAAEAAAABAAAAAAAAkZWR0cwAAABxlbHN0AAAAAAAAAAEAAAPoAAAEAAABAAAAAAMIbWRpYQAAACBtZGhkAAAAAAAAAAAAAAAAAAAyAAAAMgBVxAAAAAAALWhkbHIAAAAAAAAAAHZpZGUAAAAAAAAAAAAAAABWaWRlb0hhbmRsZXIAAAACs21pbmYAAAAUdm1oZAAAAAEAAAAAAAAAAAAAACRkaW5mAAAAHGRyZWYAAAAAAAAAAQAAAAx1cmwgAAAAAQAAAnNzdGJsAAAAv3N0c2QAAAAAAAAAAQAAAK9hdmMxAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAAEAAQABIAAAASAAAAAAAAAABFUxhdmM2Mi4yOC4xMDMgbGlieDI2NAAAAAAAAAAAAAAAGP//AAAANWF2Y0MBZAAK/+EAGGdkAAqs2UQmwEQAAAMABAAAAwDIPEiWWAEABmjr48siwP34+AAAAAAQcGFzcAAAAAEAAAABAAAAFGJ0cnQAAAAAAAAg4AAAAAAAAAAYc3R0cwAAAAAAAAABAAAAGQAAAgAAAAAUc3RzcwAAAAAAAAABAAAAAQAAANhjdHRzAAAAAAAAABkAAAABAAAEAAAAAAEAAAoAAAAAAQAABAAAAAABAAAAAAAAAAEAAAIAAAAAAQAACgAAAAABAAAEAAAAAAEAAAAAAAAAAQAAAgAAAAABAAAKAAAAAAEAAAQAAAAAAQAAAAAAAAABAAACAAAAAAEAAAoAAAAAAQAABAAAAAABAAAAAAAAAAEAAAIAAAAAAQAACgAAAAABAAAEAAAAAAEAAAAAAAAAAQAAAgAAAAABAAAKAAAAAAEAAAQAAAAAAQAAAAAAAAABAAACAAAAABxzdHNjAAAAAAAAAAEAAAABAAAAGQAAAAEAAAB4c3RzegAAAAAAAAAAAAAAGQAAAsgAAAAOAAAADAAAAAwAAAAMAAAAFAAAAA4AAAAMAAAADAAAABQAAAAOAAAADAAAAAwAAAAUAAAADgAAAAwAAAAMAAAAFAAAAA4AAAAMAAAADAAAABQAAAAOAAAADAAAAAwAAAAUc3RjbwAAAAAAAAABAAAAMAAAAGJ1ZHRhAAAAWm1ldGEAAAAAAAAAIWhkbHIAAAAAAAAAAG1kaXJhcHBsAAAAAAAAAAAAAAAALWlsc3QAAAAlqXRvbwAAAB1kYXRhAAAAAQAAAABMYXZmNjIuMTIuMTAz", 'base64');
const MISSING = '\u05d4\u05e7\u05dc\u05d8\u05d4 \u05d7\u05e1\u05e8\u05d4.mp4';
const HAVE = '\u05d4\u05e2\u05ea\u05e7 \u05de\u05d3\u05e3.mp4';

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate((MISSING) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'hi', langPick360: true, lowFxHinted: true }));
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
  const pick = await p.evaluate(async ({ HAVE }) => {
    const card = document.getElementById('offlineSaved435'); if (card && 'open' in card) card.open = true;
    const btn = document.querySelector('#offlineSavedRows435 .offline-saved-repair437435');
    if (!btn) return { ok: false, why: 'no repair button' };
    btn.click();
    await new Promise((r) => setTimeout(r, 300));
    const sel = document.getElementById('offlineRepairPick437-0');
    if (!sel) return { ok: false, why: 'no replacement select' };
    const opt = [...sel.options].find((o) => o.textContent.includes(HAVE));
    if (!opt) return { ok: false, why: 'the shelf copy is not offered' };
    sel.value = opt.value; sel.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 200));
    document.getElementById('offlineRepairReview437').click();
    await new Promise((r) => setTimeout(r, 400));
    return { ok: true };
  }, { HAVE });
  assert.ok(pick.ok, 'the repair dialog reviews the shelf copy in Hindi: ' + JSON.stringify(pick.why || ''));

  const grab = (el, a, b) => p.evaluate(({ id, a, b }) => {
    const el = document.getElementById(id);
    const rg = document.createRange(); rg.setStart(el.firstChild, a); rg.setEnd(el.firstChild, b);
    return [...rg.getClientRects()].filter((r) => r.width > 0).map((r) => ({ left: Math.round(r.left), top: Math.round(r.top), right: Math.round(r.right), bottom: Math.round(r.bottom) }));
  }, { id: el, a, b });

  const show = (r) => (r ? JSON.stringify(r) : 'missing');
  const before = (x, y) => {
    if (!x || !y || !x.length || !y.length) return false;
    const end = x[x.length - 1], start = y[0];
    if (start.top > end.bottom - 2) return true;
    return end.top >= start.top - 1 && end.right <= start.left + 1;
  };

  // (a) The Hindi frame of the replacement row: a Devanagari label, then the copy name at the end of the row.
  const row = await p.evaluate(({ HAVE }) => {
    const li = document.querySelector('#offlineRepairRows437 li');
    const el = li && [...li.querySelectorAll('p')].find((x) => x.textContent.includes(HAVE));
    if (!el) return { ok: false };
    el.id = 'row10807';
    return { ok: true, text: el.textContent.trim(), dir: getComputedStyle(el).direction, at: el.textContent.indexOf(HAVE) };
  }, { HAVE });
  assert.ok(row.ok, 'the Hindi row naming the replacement copy is on screen');
  assert.equal(row.dir, 'ltr', 'the Hindi row stays left to right; it reads ' + JSON.stringify(row.text));
  assert.ok(/^[^\x00-\x7F]/.test(row.text), 'the row opens in Devanagari, not in the English label: ' + JSON.stringify(row.text));
  const label = await grab('row10807', 0, row.at);
  const name = await grab('row10807', row.at, row.at + HAVE.length);
  assert.ok(label && name, 'the row holds a label and the copy name');
  assert.ok(before(label, name), 'the Hindi label reads before the copy name; label ' + show(label) + ', name ' + show(name));

  // (b) The session count line: two numbers inside Devanagari sentences, each after the word it counts.
  const counts = await p.evaluate(() => {
    const rows = [...document.querySelectorAll('#offlineSavedRows435 p')];
    const el = rows.find((x) => /\d/.test(x.textContent));
    if (!el) return { ok: false };
    el.id = 'counts10807';
    const t = el.textContent;
    const digits = [...t.matchAll(/\d+/g)].map((m) => ({ at: m.index, len: m[0].length }));
    return { ok: true, text: t.trim(), dir: getComputedStyle(el).direction, digits };
  });
  assert.ok(counts.ok, 'the Hindi session row counts its files and its missing copies');
  assert.equal(counts.dir, 'ltr', 'the Hindi count line stays left to right; it reads ' + JSON.stringify(counts.text));
  assert.equal(counts.digits.length, 2, 'the line holds the two numbers it is made of: ' + JSON.stringify(counts.text));
  const first = await grab('counts10807', counts.digits[0].at, counts.digits[0].at + counts.digits[0].len);
  const second = await grab('counts10807', counts.digits[1].at, counts.digits[1].at + counts.digits[1].len);
  const beforeFirst = await grab('counts10807', 0, counts.digits[0].at);
  const beforeSecond = await grab('counts10807', counts.digits[0].at + counts.digits[0].len, counts.digits[1].at);
  assert.ok(first && second && beforeFirst && beforeSecond, 'the count line holds both numbers and the words in front of them');
  assert.ok(before(beforeFirst, first), 'the first count sits after the Hindi words it counts; words ' + show(beforeFirst) + ', number ' + show(first));
  assert.ok(before(beforeSecond, second), 'the second count sits after its Hindi words too; words ' + show(beforeSecond) + ', number ' + show(second));

  // (c) The control: a Hindi label followed by a name with no Latin tail and a bare number. The number is pulled to the
  // left of the name, which is the fault this test is built to see - so the line above proves something about the row.
  const control = await p.evaluate(() => {
    const el = document.getElementById('row10807');
    // Short enough to stay on one line: a wrapped control would put the number on the next line and prove nothing.
    el.textContent = '\u092b\u093c\u093e\u0907\u0932: \u05d4\u05e7\u05dc\u05d8\u05d4 2222';
    const t = el.textContent;
    return { text: t.trim(), name: t.indexOf('\u05d4\u05e7\u05dc\u05d8\u05d4'), num: t.indexOf('2222') };
  });
  const cName = await grab('row10807', control.name, control.name + '\u05d4\u05e7\u05dc\u05d8\u05d4'.length);
  const cNum = await grab('row10807', control.num, control.num + 4);
  assert.ok(cName && cNum, 'the control row holds a bare name and a number: ' + JSON.stringify(control.text));
  assert.ok(!before(cName, cNum), 'the control is the fault this test is built to see: a bare number after such a name is pulled to its left; name ' + show(cName) + ', number ' + show(cNum));

  console.log('PASS the Hindi rows keep their order: the label before the copy name, and both counts after their words');
}).catch((e) => { console.error(e.message || e); process.exitCode = 1; });
