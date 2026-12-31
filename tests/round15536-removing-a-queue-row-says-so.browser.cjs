// GUARD-BUDGET: 60 s - it boots the page, picks three files and removes two rows; a 5 s default is too short.
// Run: node tests/round15536-removing-a-queue-row-says-so.browser.cjs
// Round 15536 (w16): removing a queue row announced itself only when the row was the file that was open - the other rows went
// silently, and Backspace removed a row while the row button advertised only Delete, so a screen reader user heard nothing
// and had no idea the key was theirs to press.
const assert = require('node:assert/strict');
const fixture = require('./round548-video-fixture.cjs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const base = fixture();
  const mk = (name) => ({ name, mimeType: base.mimeType, buffer: base.buffer });

  const rows = () => p.evaluate(() => document.querySelectorAll('#lpQueue li').length);
  // only regions a person can see: a message written into a hidden region is not an announcement
  const said = () => p.evaluate(() => Array.from(document.querySelectorAll('[aria-live="polite"],[aria-live="assertive"],[role="status"],[role="alert"]'))
    .filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; })
    .map((e) => (e.textContent || '').trim().replace(/\s+/g, ' ')).filter(Boolean).join(' | '));

  await boot();
  await p.locator('#lpFile').setInputFiles([mk('a.mp4'), mk('b.mp4'), mk('c.mp4')]);
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await p.waitForFunction(() => document.querySelectorAll('#lpQueue li').length === 3, null, { timeout: 15000 });
  await p.waitForTimeout(600);

  // the row button names the keys that remove it, and both of them are its own
  const keys = await p.evaluate(() => {
    const b = document.querySelectorAll('#lpQueue li button[data-file-index]')[1];
    return b ? (b.getAttribute('aria-keyshortcuts') || '') : '';
  });
  assert.match(keys, /Delete/, 'the row button names Delete as its shortcut, got ' + JSON.stringify(keys));
  assert.match(keys, /Backspace/, 'and Backspace, which removes the row too, got ' + JSON.stringify(keys));

  // removing a row that is not the open file says so
  await p.evaluate(() => { const b = document.querySelectorAll('#lpQueue li button[data-file-index]')[1]; b.focus(); });
  await p.keyboard.press('Delete');
  await p.waitForFunction(() => document.querySelectorAll('#lpQueue li').length === 2, null, { timeout: 8000 });
  await p.waitForTimeout(500);
  const afterDelete = await said();
  assert.match(afterDelete, /Removed b\.mp4 from the selection/, 'removing a row says which row went, got ' + JSON.stringify(afterDelete.slice(0, 300)));

  // and so does Backspace, which is the same removal
  await p.evaluate(() => { const b = document.querySelectorAll('#lpQueue li button[data-file-index]')[1]; b.focus(); });
  await p.keyboard.press('Backspace');
  await p.waitForFunction(() => document.querySelectorAll('#lpQueue li').length === 1, null, { timeout: 8000 });
  await p.waitForTimeout(500);
  const afterBackspace = await said();
  assert.match(afterBackspace, /Removed c\.mp4 from the selection/, 'Backspace removing a row says which row went, got ' + JSON.stringify(afterBackspace.slice(0, 300)));

  console.log('PASS round15536: removing a queue row announces the row it removed, and the row names Delete and Backspace');
});
