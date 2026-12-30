// Round 11248 (w6): the bookmarks import reported a file it had just read and found no links in as one it "could not read",
// and its read failures said the same sentence with no next step. The empty file now says what it is and names the file to
// pick; the read failures reuse 8971's sentence. Measured on main: a real, readable HTML file with no links said
// "That file could not be read as a bookmarks file."
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, origin }) => {
  await p.goto(origin + '/index.html', { waitUntil: 'domcontentloaded' });
  await p.waitForSelector('#bmFile', { state: 'attached', timeout: 40000 });
  async function pick(text, failRead) {
    await p.evaluate(({ text, failRead }) => {
      if (failRead) {
        window.__RealFileReader = window.__RealFileReader || window.FileReader;
        window.FileReader = function () { this.onload = null; this.onerror = null; };
        window.FileReader.prototype.readAsText = function () { const self = this; setTimeout(() => { if (self.onerror) self.onerror(new Event('error')); }, 0); };
      } else if (window.__RealFileReader) { window.FileReader = window.__RealFileReader; }
      const inp = document.getElementById('bmFile');
      const dt = new DataTransfer();
      dt.items.add(new File([text], 'bookmarks.html', { type: 'text/html' }));
      inp.files = dt.files;
      inp.dispatchEvent(new Event('change', { bubbles: true }));
    }, { text, failRead });
    await p.waitForFunction(() => (document.getElementById('bmMsg') || {}).textContent, null, { timeout: 15000 });
    return (await p.evaluate(() => document.getElementById('bmMsg').textContent)).trim();
  }
  const unreadable = await pick('x', true);
  assert.equal(unreadable, 'Could not read that file - pick it again.', 'a file the browser could not read says to pick it again: ' + unreadable);
  // a fresh page for the second case: a stubbed reader left behind would measure the stub, not the app
  await p.goto(origin + '/index.html', { waitUntil: 'domcontentloaded' });
  await p.waitForSelector('#bmFile', { state: 'attached', timeout: 40000 });
  const empty = await pick('<html><body><p>nothing here</p></body></html>', false);
  assert.equal(empty, 'That file was read but has no links in it - pick the bookmarks file you exported.', 'a file that was read and has no links says so and names the file to pick: ' + empty);
  // the folders mode has its own read failure, on the same input, and it said the same old sentence
  await p.goto(origin + '/index.html', { waitUntil: 'domcontentloaded' });
  await p.waitForSelector('#bmFile', { state: 'attached', timeout: 40000 });
  const folders = await p.evaluate(async () => {
    const box = document.getElementById('bmFolders');
    if (box && !box.checked) { box.checked = true; box.dispatchEvent(new Event('change', { bubbles: true })); }
    window.__RealFileReader = window.__RealFileReader || window.FileReader;
    window.FileReader = function () { this.onload = null; this.onerror = null; };
    window.FileReader.prototype.readAsText = function () { const self = this; setTimeout(() => { if (self.onerror) self.onerror(new Event('error')); }, 0); };
    const inp = document.getElementById('bmFile');
    const dt = new DataTransfer();
    dt.items.add(new File(['x'], 'bookmarks.html', { type: 'text/html' }));
    inp.files = dt.files;
    inp.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 1200));
    return (document.getElementById('bmMsg') || {}).textContent || '';
  });
  assert.equal(folders.trim(), 'Could not read that file - pick it again.', 'the folders-mode read failure says the same: ' + folders);
  console.log('Round 11248: a bookmarks file that was read but has no links no longer claims it could not be read');
});
