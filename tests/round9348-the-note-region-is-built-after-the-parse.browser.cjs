// Round 9348: round 9140 built the note region at load so a screen reader has somewhere to hear the first note,
// and it did it inside the parse - `try { toastBuild(); }` ran while the 12 MB document was still being parsed.
// Measured on an empty library, three cold runs each: 3633 ms before 9140, 5396 ms after it, 3817 ms with the same
// build moved past the parse. Building a live region during the parse costs the page 1.7 s, and every visitor pays
// it before the app has anything to be slow about.
//
// Two halves: the source keeps the build out of the parse (and keeps toast()'s lazy build as the fallback), and the
// property 9140 established still holds - the region is there and empty before the first note.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('./round538-harness.cjs')(async ({ p }) => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.equal(src.includes('  try { toastBuild(); } catch (e) {}\n'), false,
    'no bare build of the note region in the parse - that call is the 1.7 s');
  assert.equal(src.includes('document.addEventListener("DOMContentLoaded", function () { try { toastBuild(); } catch (e) {} })'), true,
    'the build waits for DOMContentLoaded');
  assert.equal(src.includes('if (!toastEl) toastBuild();'), true, 'toast() still builds it if a note beats the parse');

  const before = await p.evaluate(() => {
    const t = document.getElementById('vpToast');
    return { present: !!t, text: t ? t.textContent : null, live: t ? t.getAttribute('aria-live') : null };
  });
  assert.equal(before.present, true, 'and the region is still there, empty, before the first note');
  assert.equal(before.text, '', 'empty, so the first note is a change inside it');
  assert.equal(before.live, 'polite', 'polite, as 9140 left it');
  console.log('PASS the note region is built after the parse and is there before the first note');
}).catch(error => { console.error(error); process.exitCode = 1; });
