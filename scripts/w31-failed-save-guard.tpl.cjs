/* ROUNDMARK (w31): a file save that cannot start says the save failed, not the clipboard.
   Eleven save chips and one shared save helper answered a download that never started with "Could not copy - the browser
   would not let this page use the clipboard. Select the text and copy it by hand." A person who taps "Save list as text
   file" and reads that goes looking for text on the page to select - there is none, and the clipboard was never asked.
   The app already owns the true sentence for this, "Could not save the file. Try again." (round 11791 gave it to the two
   playlist chips), and it has its Hindi and Gujarati rows.

   Two parts, because the defect is a shape rather than one site: the sweep reads the assembled page for every catch that
   follows a download and still carries the clipboard sentence, and the measurement drives the 500-row local list - the
   largest list the app holds - through a save the browser refuses and reads what the chip says on screen. The control
   saves the same 500 rows with the browser able to save again, so a chip that stopped working cannot pass as a fix. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const CLIP = 'Could not copy - the browser would not let this page use the clipboard. Select the text and copy it by hand.';
const SAVE = 'Could not save the file. Try again.';
const src = require('./page-source.cjs')();

// A catch that answers a download: the nearest `catch` before the sentence, and the `try` that catch belongs to, whose
// body creates the download. The window is bounded so a copy handler that merely sits after a save in the same block is
// not counted as one (a loose 1500-character window reported 22 sites, ten of them copies that were right).
function savePathsBlaminClipboard(source) {
  const out = [];
  let i = -1;
  while ((i = source.indexOf(CLIP, i + 1)) >= 0) {
    const c = source.lastIndexOf('catch', i);
    if (c < 0 || i - c > 320) continue;
    const t = source.lastIndexOf('try', c);
    if (t < 0) continue;
    const body = source.slice(t, c);
    if (body.indexOf('.download') < 0 || body.length > 2500) continue;
    out.push(body.replace(/\s+/g, ' ').slice(-110));
  }
  return out;
}
const bad = savePathsBlaminClipboard(src);
assert.deepEqual(bad, [], 'a failed file save answers with the clipboard sentence at ' + bad.length + ' site(s): ' + JSON.stringify(bad.slice(0, 4)));
// The fix must be the sentence the app already translates, not a new English-only line.
assert.ok(src.indexOf('"' + SAVE + '": ["') >= 0, 'the save sentence has its Hindi and Gujarati rows');

require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(() => {
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
    window.__w31 = [];
    const grab = () => { const el = document.getElementById('vpToast'); const x = el ? el.textContent.trim() : ''; if (x && window.__w31.indexOf(x) < 0) window.__w31.push(x); };
    new MutationObserver(grab).observe(document.body, { subtree: true, childList: true, characterData: true });
  });

  const N = 500;
  const media = Array.from({ length: N }, (_, i) => ({ name: 'clip-' + String(i).padStart(4, '0') + '.mp4', mimeType: 'video/mp4', buffer: Buffer.alloc(40 + i, 1) }));
  await p.setInputFiles('#lpFile', media);
  await p.waitForFunction((n) => (document.getElementById('lpPickName') || {}).textContent === n + ' files chosen', N, { timeout: 30000 });

  // the save that cannot start: the browser refuses the blob url, which is the same failure a blocked download gives
  await p.evaluate(() => { window.__w31orig = URL.createObjectURL; URL.createObjectURL = function () { throw new Error('refused'); }; window.__w31.length = 0; });
  await p.click('#lpTxtBtn');
  await p.waitForFunction(() => (window.__w31 || []).some((x) => /Could not/.test(x)), null, { timeout: 20000 });
  const failed = await p.evaluate(() => window.__w31.slice());
  assert.ok(!failed.some((x) => x.indexOf(CLIP) >= 0), 'a save that could not start blames the clipboard: ' + JSON.stringify(failed));
  assert.ok(failed.some((x) => x.indexOf(SAVE) >= 0), 'the chip does not say the file could not be saved: ' + JSON.stringify(failed));

  // the control: the same chip, the same 500 rows, the browser able to save
  await p.evaluate(() => { URL.createObjectURL = window.__w31orig; window.__w31.length = 0; });
  const dl = p.waitForEvent('download', { timeout: 30000 }).catch(() => null);
  await p.click('#lpTxtBtn');
  const d = await dl;
  // the failure's line may still be in the toast queue, so the control waits for its own line rather than reading at once
  await p.waitForFunction(() => (window.__w31 || []).some((x) => x.indexOf('File list saved as a text file') >= 0), null, { timeout: 20000 }).catch(() => null);
  const said = await p.evaluate(() => window.__w31.slice());
  assert.ok(d, 'the control saved no file at all: ' + JSON.stringify(said));
  const rows = fs.readFileSync(await d.path(), 'utf8').split('\n').filter(Boolean);
  assert.equal(rows.length, N, 'the saved list holds ' + rows.length + ' rows, not 500');
  assert.ok(said.some((x) => x.indexOf('File list saved as a text file') >= 0), 'the control does not say it saved the list: ' + JSON.stringify(said));
  assert.deepEqual(errors, []);
  console.log('PASS a save that cannot start says the file could not be saved, and the 500-row list still saves');
}).catch((e) => { console.error(e); process.exitCode = 1; });
