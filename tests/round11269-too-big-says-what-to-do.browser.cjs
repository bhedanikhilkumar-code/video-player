// Round 11269 (w6): both text imports refused a file over the 100 KB cap with "That file is too big (100 KB at most)." and
// stopped - no next step, and nothing saying the import had not happened. The chapters import can point at a smaller text
// file; the notes import cannot make the file smaller for you, so it says nothing was imported and how to split it.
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
  const big = 'x'.repeat(102401);
  await p.goto(origin + '/index.html?v=dQw4w9WgXcQ', { waitUntil: 'domcontentloaded' });
  await p.waitForSelector('#markFileIn', { state: 'attached', timeout: 40000 });
  const chapters = await p.evaluate((text) => {
    const inp = document.getElementById('markFileIn');
    const dt = new DataTransfer(); dt.items.add(new File([text], 'moments.txt', { type: 'text/plain' }));
    inp.files = dt.files; inp.dispatchEvent(new Event('change', { bubbles: true }));
    return (document.getElementById('markPasteMsg') || {}).textContent || '';
  }, big);
  assert.equal(chapters.trim(), 'That file is too big (100 KB at most) - pick a smaller text file.', 'the chapters file says what to do: ' + chapters);
  await p.goto(origin + '/index.html', { waitUntil: 'domcontentloaded' });
  await p.waitForSelector('#notesFileIn', { state: 'attached', timeout: 40000 });
  await p.evaluate((text) => {
    window.__toasts = [];
    const inp = document.getElementById('notesFileIn');
    const dt = new DataTransfer(); dt.items.add(new File([text], 'notes.txt', { type: 'text/plain' }));
    inp.files = dt.files; inp.dispatchEvent(new Event('change', { bubbles: true }));
  }, big);
  await p.waitForFunction(() => window.__toasts.length > 0, null, { timeout: 15000 });
  const notes = (await p.evaluate(() => window.__toasts[window.__toasts.length - 1])).trim();
  assert.equal(notes, 'That file is too big (100 KB at most) - nothing was imported; split it into smaller files.', 'the notes file says nothing landed and how to split it: ' + notes);
  console.log('Round 11269: both text imports say what to do with a file over the cap');
});
