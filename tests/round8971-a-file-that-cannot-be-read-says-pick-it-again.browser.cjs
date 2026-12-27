// Round 8971 (w6): a file that could not be read said only that, on both paths that take a file - the chapters import and
// the notes import. Each knows which file it was handed and has exactly one next step, so each now says to pick it again.
// Measured on main: both read "That file could not be read." with nothing to do next. The FileReader is stubbed here to
// fail, because that is the state under test: the app's words when the read fails, not the browser's ability to read.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, origin }) => {
  await p.addInitScript(() => {
    window.__toasts = [];
    const obs = new MutationObserver(() => {
      const t = document.getElementById('vpToast');
      if (t && t.textContent.trim()) window.__toasts.push(t.textContent.trim());
    });
    document.addEventListener('DOMContentLoaded', () => obs.observe(document.body, { subtree: true, childList: true, characterData: true }));
  });
  await p.goto(origin + '/index.html?v=dQw4w9WgXcQ', { waitUntil: 'domcontentloaded' });
  await p.waitForSelector('#markFileIn', { state: 'attached', timeout: 40000 });
  await p.evaluate(() => {
    window.FileReader = function () { this.onload = null; this.onerror = null; };
    window.FileReader.prototype.readAsText = function () { const self = this; setTimeout(() => { if (self.onerror) self.onerror(new Event('error')); }, 0); };
    window.__pick = (id) => {
      const inp = document.getElementById(id);
      const dt = new DataTransfer();
      dt.items.add(new File(['x'], 'moments.txt', { type: 'text/plain' }));
      inp.files = dt.files;
      inp.dispatchEvent(new Event('change', { bubbles: true }));
    };
  });
  await p.evaluate(() => window.__pick('markFileIn'));
  await p.waitForFunction(() => (document.getElementById('markPasteMsg') || {}).textContent, null, { timeout: 10000 });
  const line = (await p.evaluate(() => document.getElementById('markPasteMsg').textContent)).trim();
  assert.equal(line, 'Could not read that file - pick it again.', 'the chapters file says what to do next: ' + line);
  await p.evaluate(() => window.__pick('notesFileIn'));
  await p.waitForFunction(() => window.__toasts.length > 0, null, { timeout: 10000 });
  const toastText = (await p.evaluate(() => window.__toasts[window.__toasts.length - 1])).trim();
  assert.equal(toastText, 'Could not read that file - pick it again.', 'the notes file says the same, and what to do next: ' + toastText);
  console.log('Round 8971: a file that cannot be read says so and says to pick it again, on both file paths');
});
