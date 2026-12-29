// Round 9652 (w2): the reader rebuilt all forty of its rows on every keystroke in the search box.
//
// Measured on a 2,000-cue file: rebuilding 40 rows costs 34-109 ms of layout, updating the same 40 rows where they
// stand costs 0 ms after the first. The rows are a fixed pool now - each paint rewrites the row's time, its text
// span and its highlight, and hides the rows the page does not need.
//
// The two things an in-place update gets wrong, tested here:
//   - a highlighted row still runs its own line when it is clicked (the handler is bound once, to the pool button,
//     and reads the row's own index at click time);
//   - a row that stops matching loses its highlight, and does not come back carrying the old one.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 900 });
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { if (!d.open) d.open = true; }); });

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9652-'));
  const cues = path.join(dir, 'cues.vtt');
  fs.writeFileSync(cues, 'WEBVTT\n\n00:00:01.000 --> 00:00:03.000\nthe quick brown fox\n\n00:00:05.000 --> 00:00:07.000\nsecond line here\n\n00:00:09.000 --> 00:00:11.000\nthird line here\n', 'utf8');
  await p.setInputFiles('#lpFile', path.join(__dirname, 'round9218-thirty-seconds.mp4'));
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2; }, null, { timeout: 20000 });
  await p.evaluate(() => { const s = document.getElementById('trTarget261'); s.value = 'local'; s.dispatchEvent(new Event('change')); });
  await p.locator('#trFile261').setInputFiles(cues);
  await p.waitForTimeout(1200);

  const search = async (q) => {
    await p.fill('#trSearch261', q);
    await p.waitForTimeout(350);
    return p.evaluate(() => [...document.querySelectorAll('#trLines261 .chip')].filter((b) => !b.hidden).map((b) => ({
      text: b.textContent.replace(/\s+/g, ' ').trim(),
      marked: b.querySelectorAll('.lshl5558').length,
      cue: b.dataset.cue261,
    })));
  };

  // A highlighted row is still the row it says it is, and clicking it plays that line.
  const quick = await search('quick');
  assert.equal(quick.length, 1, 'one row matches: ' + JSON.stringify(quick));
  assert.equal(quick[0].marked, 1, 'and the match is marked: ' + JSON.stringify(quick));
  await p.evaluate(() => [...document.querySelectorAll('#trLines261 .chip')].filter((b) => !b.hidden)[0].click());
  await p.waitForTimeout(700);
  const played = await p.evaluate(() => Math.round((document.getElementById('lpVideo').currentTime || 0) * 10) / 10);
  assert.ok(played >= 0.9 && played <= 1.6, 'clicking the highlighted row played its line, not another: ' + played);

  // A row that stops matching loses the highlight and does not come back with it.
  const none = await search('zzzz');
  assert.equal(none.length, 0, 'nothing matches: ' + JSON.stringify(none));
  const empty = await p.evaluate(() => {
    const p2 = [...document.querySelectorAll('#trLines261 p')].filter((n) => !n.hidden).map((n) => n.textContent.trim());
    return p2;
  });
  assert.equal(empty.length, 1, 'and the list says so: ' + JSON.stringify(empty));
  const back = await search('');
  assert.equal(back.length, 3, 'clearing the search brings every row back: ' + JSON.stringify(back));
  assert.deepEqual(back.map((r) => r.marked), [0, 0, 0], 'and none of them keeps an old highlight: ' + JSON.stringify(back));

  const again = await search('quick');
  assert.equal(again[0].marked, 1, 'and the highlight comes back where it belongs: ' + JSON.stringify(again));

  assert.deepEqual(errors, []);
  console.log('PASS the reader reuses its rows, keeps them clickable, and does not keep stale highlights');
}).catch((e) => { console.error(e); process.exitCode = 1; });
