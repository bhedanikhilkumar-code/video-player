// Round 11246 (w6): the passport import refused three different files with one sentence - "That file is not a video
// passport." - and never said what to do about it: a file over the 1 MB cap, a file that is not JSON at all, and a JSON
// file that is not this app's passport. Each branch knows which it is, so each now says so, and the two that mean "wrong
// file" say to pick the file the passport was saved as. Measured on main: all three gave the same dead-end sentence.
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
  await p.waitForSelector('#passImpFile449', { state: 'attached', timeout: 40000 });
  async function pick(name, text) {
    await p.evaluate(({ name, text }) => {
      window.__toasts = [];
      const inp = document.getElementById('passImpFile449');
      const dt = new DataTransfer();
      dt.items.add(new File([text], name, { type: 'application/json' }));
      inp.files = dt.files;
      inp.dispatchEvent(new Event('change', { bubbles: true }));
    }, { name, text });
    await p.waitForFunction(() => window.__toasts.length > 0, null, { timeout: 15000 });
    return (await p.evaluate(() => window.__toasts[window.__toasts.length - 1])).trim();
  }
  const big = await pick('passport.json', 'x'.repeat(1048577));
  assert.equal(big, 'That file is too big to be a video passport. Pick the passport file, not the video.', 'the oversized file names the size problem and the right file: ' + big);
  const notJson = await pick('passport.json', 'this is not json');
  assert.equal(notJson, 'That file is not a video passport - pick the file the passport was saved as.', 'a file that is not JSON says what to pick: ' + notJson);
  const wrongKind = await pick('passport.json', '{"kind":"something-else","id":"dQw4w9WgXcQ"}');
  assert.equal(wrongKind, 'That file is not a video passport from this app - pick the file the passport was saved as.', 'a JSON file from elsewhere says so: ' + wrongKind);
  console.log('Round 11246: the three passport-import refusals say which one happened and what to pick');
});
