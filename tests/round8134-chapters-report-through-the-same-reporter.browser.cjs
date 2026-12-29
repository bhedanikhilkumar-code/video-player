/* Round 8134 (w2): chapters was the one store the restore reporter could not see. The reason was a
   shape, not a decision: the import cleans vp-chapters.v1 at the source - s["vp-chapters.v1"] =
   __vpCleanChapters3301(...) - so by the time the raw-versus-cleaned comparison ran, the raw value was
   already gone and a file whose rows the cleaner refused left no trace in either count. The line could
   say "Chapters restored: 1" and stay silent about the file it dropped.
   The fix is the shape, not a second counter: the raw value is captured just before that assignment and
   handed to the same reporter the other stores use, so chapters is counted once, in one place, with one
   sentence. A second counter beside the first would have been the defect this whole family of rounds
   exists to avoid.
   Driven here: a backup with one file whose rows cannot be shown and one that can. The restore must name
   the dropped file in the "not restored" line and count the kept one in its own line - both facts, from
   one pass. */
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);

  await p.evaluate(() => {
    try { sessionStorage.removeItem('probe8134'); } catch (e) {}
    const box = document.getElementById('libBackupMsg');
    const grab = () => { const t = box ? box.textContent : ''; if (/Chapters/.test(t)) { try { sessionStorage.setItem('probe8134', t); } catch (e) {} } };
    new MutationObserver(grab).observe(box, { childList: true, characterData: true, subtree: true });
    // Round 8853: keys are the shapes the app itself writes - a video id, or name|size|lastModified for a local file.
    // A fixture with keys the app cannot produce cannot see the key rule at all.
    const backup = { app: 'hd-video-player', version: 2, settings: { 'vp-chapters.v1': {
      'bad.mp4|11|1700000000': [{ t: 'abc', name: 'x' }],   // a time that is not a number: the cleaner refuses the file
      'good.mp4|22|1700000000': [{ t: 90, name: 'A' }],
    } } };
    const input = document.getElementById('libImportFile');
    const file = new File([JSON.stringify(backup)], 'backup.json', { type: 'application/json' });
    Object.defineProperty(input, 'files', { value: [file], configurable: true });
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });

  await new Promise((r) => setTimeout(r, 4000));
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 15000 });
  const out = await p.evaluate(() => ({
    text: (function () { try { return sessionStorage.getItem('probe8134') || '(the line never appeared)'; } catch (e) { return '(no sessionStorage)'; } })(),
    stored: localStorage.getItem('vp-chapters.v1'),
  }));

  assert.match(out.text, /Not restored from the file: Chapters 1/, 'the dropped file is named in the not-restored line: ' + out.text);
  assert.match(out.text, /Chapters restored: 1/, 'the kept file is still counted: ' + out.text);
  assert.equal((out.text.match(/Chapters/g) || []).length, 2, 'chapters is named twice and no more - once for what came back, once for what did not: ' + out.text);
  assert.ok(!/bad\.mp4/.test(String(out.stored)), 'the refused file is not in the store: ' + out.stored);
  assert.ok(/good\.mp4/.test(String(out.stored)), 'the readable file is in the store: ' + out.stored);

  assert.deepEqual(errors, []);
  console.log('PASS chapters reports through the same reporter: "' + out.text.trim() + '"');
}).catch((e) => { console.error(e); process.exitCode = 1; });
