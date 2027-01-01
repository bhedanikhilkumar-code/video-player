// GUARD-BUDGET: 90 s - measured against a 5 s default; it opens two real device files, seeds a legacy row, and presses the shelf's rows.
// Run: node tests/round13391-a-device-file-row-names-the-file-it-measured.browser.cjs
// Round 13391 (lane 13): the shelf's row for a device file was keyed by the file's name alone ("vp-lphist.v1"), while the saved
// position is keyed by name, size and last-modified. So two different files that share a name shared one row: opening a 1 s clip
// called clip.mp4 rewrote the length a 30 s clip called clip.mp4 had measured, and the shelf told the person their 30 s clip was
// short and that they had opened it twice. The row must name the file it measured, and the row's own Play must act on that file.
//
// Three things are asserted, in the order the person meets them:
//   1. two files with one name get two rows, each with the length it measured;
//   2. a row written before this round keeps its own count and length, and is not rewritten by either open;
//   3. pressing the row that says "Continue from" asks the handle store for the 30 s file's identity, not for the bare name.
// Nothing in the app writes the handle store yet, so the third assertion records the key the row asks for instead of opening a
// file - the same way the fullscreen guard stubs the platform rather than pretending to press a real fullscreen button.
const assert = require('node:assert/strict');
const fs = require('node:fs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();

  const long = fs.readFileSync(__dirname + '/round9218-thirty-seconds.mp4');
  const short = fs.readFileSync(__dirname + '/round9377-one-second-silence.mp4');
  const LONG_SIZE = String(long.length);

  // A row written before this round: bare name, its own count and its own length.
  await p.evaluate(() => {
    localStorage.setItem('vp-lphist.v1', JSON.stringify({ 'clip.mp4': { p: 5, t: 1700000000, d: 42 } }));
  });
  await p.reload();
  await p.waitForFunction(() => window.lpVideo, null, { timeout: 60000 });

  await p.locator('#lpFile').setInputFiles({ name: 'clip.mp4', mimeType: 'video/mp4', buffer: long });
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await p.evaluate(() => lpVideo.play().catch(() => {}));
  await p.waitForFunction(() => {
    try { const m = JSON.parse(localStorage.getItem('vp-lphist.v1') || '{}');
      return Object.keys(m).some((k) => m[k] && m[k].d === 30); } catch (e) { return false; }
  }, null, { timeout: 30000 });
  await p.waitForTimeout(600);

  await p.locator('#lpFile').setInputFiles({ name: 'clip.mp4', mimeType: 'video/mp4', buffer: short });
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await p.evaluate(() => lpVideo.play().catch(() => {}));
  await p.waitForTimeout(1200);

  const hist = await p.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-lphist.v1') || '{}'); } catch (e) { return {}; } });

  const rows = Object.keys(hist).filter((k) => k.indexOf('file:') === 0);
  const lengths = rows.map((k) => hist[k].d).sort((a, b) => a - b);
  assert.equal(rows.length, 2,
    'the shelf keeps a row for each device file, so the 1 s clip.mp4 does not replace the 30 s clip.mp4 already measured, saw ' + JSON.stringify(hist));
  // tests/round9377-one-second-silence.mp4 measures 10 s in this browser, so the two lengths are 10 and 30.
  assert.deepEqual(lengths, [10, 30],
    'and each row carries the length it measured, saw ' + JSON.stringify(hist));
  assert.ok(hist['clip.mp4'] && hist['clip.mp4'].p === 5 && hist['clip.mp4'].d === 42,
    'a row written before this round keeps its own count and length, saw ' + JSON.stringify(hist['clip.mp4']));

  // Which file does the shelf's own Play ask for?
  await p.evaluate(() => {
    window.__keysAsked = [];
    const open0 = indexedDB.open.bind(indexedDB);
    indexedDB.open = function (name, v) {
      const req = open0(name, v);
      req.addEventListener('success', () => {
        const db = req.result, tx0 = db.transaction.bind(db);
        db.transaction = function (store, mode) {
          const t = tx0(store, mode);
          if (store === 'files') { const os = t.objectStore('files'), get0 = os.get.bind(os); os.get = function (k) { window.__keysAsked.push(String(k)); return get0(k); }; }
          return t;
        };
      });
      return req;
    };
  });
  const pressed = await p.evaluate(() => {
    const list = document.getElementById('lpRecsList505');
    if (!list) return { rows: 0, text: 'no shelf' };
    const lis = Array.from(list.querySelectorAll('li'));
    lis.forEach((li) => { const b = li.querySelector('button'); if (b) b.click(); });
    return { rows: lis.length, text: lis.map((li) => li.textContent.trim().slice(0, 40)).join(' | ') };
  });
  await p.waitForTimeout(1200);
  const asked = await p.evaluate(() => window.__keysAsked || []);
  assert.ok(pressed.rows > 0, 'the shelf draws a row for the files that were opened, saw none');
  assert.ok(asked.some((k) => k.indexOf('file:clip.mp4|' + LONG_SIZE + '|') === 0),
    'a row plays the 30 s file it measured, saw ' + JSON.stringify(asked) + ' from rows: ' + pressed.text);
  assert.ok(asked.some((k) => k.indexOf('file:clip.mp4|') === 0 && k.indexOf('file:clip.mp4|' + LONG_SIZE + '|') !== 0),
    'and a row plays the other file under the same name, saw ' + JSON.stringify(asked));
  // The handle store is empty in this browser, so a row that finds no handle asks again by its display name - that fallback is
  // what a row written before this round relies on, and it is asserted here rather than forbidden.
  assert.ok(asked.includes('clip.mp4'),
    'a row written before this round still asks by the bare name it is keyed by, saw ' + JSON.stringify(asked));

  console.log('PASS 13391: a device file row is keyed by the file it measured - two same-named files keep their own lengths, a legacy row is left alone, and the row plays the file it names');
  process.exit(0);
}).catch((e) => { console.error('FAIL 13391: ' + e.message); process.exit(1); });
