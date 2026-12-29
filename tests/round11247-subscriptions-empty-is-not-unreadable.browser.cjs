// Round 11247 (w6): a subscriptions file that was read fine and carried no channel rows said the same sentence as one the
// browser could not read at all - "That file could not be read as a subscriptions list." - so a file that had just been
// read was reported as unreadable, and neither case said what to pick next. Measured on main: both gave that sentence.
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
  await p.goto(origin + '/index.html', { waitUntil: 'domcontentloaded' });
  await p.waitForSelector('#chanImportFile', { state: 'attached', timeout: 40000 });
  async function pick(text, failRead) {
    await p.evaluate(({ text, failRead }) => {
      window.__toasts = [];
      if (failRead) {
        window.__RealFileReader = window.__RealFileReader || window.FileReader;
        window.FileReader = function () { this.onload = null; this.onerror = null; };
        window.FileReader.prototype.readAsText = function () { const self = this; setTimeout(() => { if (self.onerror) self.onerror(new Event('error')); }, 0); };
      }
      if (!failRead && window.__RealFileReader) window.FileReader = window.__RealFileReader;
      const inp = document.getElementById('chanImportFile');
      const dt = new DataTransfer();
      dt.items.add(new File([text], 'subscriptions.csv', { type: 'text/csv' }));
      inp.files = dt.files;
      inp.dispatchEvent(new Event('change', { bubbles: true }));
    }, { text, failRead });
    await p.waitForFunction(() => window.__toasts.length > 0, null, { timeout: 15000 });
    return (await p.evaluate(() => window.__toasts[window.__toasts.length - 1])).trim();
  }
  const unreadable = await pick('x', true);
  assert.equal(unreadable, 'Could not read that file - pick it again.', 'a file the browser could not read says to pick it again: ' + unreadable);
  // a fresh page for the second case: the stubbed reader above lives on window, and a real read must be the real one
  await p.goto(origin + '/index.html', { waitUntil: 'domcontentloaded' });
  await p.waitForSelector('#chanImportFile', { state: 'attached', timeout: 40000 });
  const empty = await pick('hello\nworld\n', false);
  assert.equal(empty, 'That file was read but has no channels in it - pick subscriptions.csv from a Google Takeout export.', 'a file that was read and has no channels says so and names the file to pick: ' + empty);
  console.log('Round 11247: a subscriptions file that was read but empty no longer claims it could not be read');
});
