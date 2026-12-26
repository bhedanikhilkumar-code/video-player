// Round 9020 (w6): when the record behind "Undo last import" cannot be read, the app said "Could not undo the import." -
// nothing about why, and nothing about the state the person was left in, which is the thing they are afraid of after
// clicking Undo. The refusal happens before anything is written, so the sentence says that too. Measured on main: the
// bare sentence. The record is set to a shape this version cannot read, which is the state the button is reachable in.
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
  await p.evaluate(() => sessionStorage.setItem('vp-import-undo', '{"queue":1}'));
  await p.goto(origin + '/index.html', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => { const b = document.getElementById('libUndoImport'); return b && !b.hidden; }, null, { timeout: 40000 });
  await p.evaluate(() => { window.__toasts = []; document.getElementById('libUndoImport').click(); });
  await p.waitForFunction(() => window.__toasts.length > 0, null, { timeout: 15000 });
  const said = (await p.evaluate(() => window.__toasts[window.__toasts.length - 1])).trim();
  assert.equal(said, "Could not undo the import - this tab's record of it cannot be read, and nothing was changed.",
    'the refusal says why and that nothing changed: ' + said);
  console.log('Round 9020: a failed undo says the record cannot be read and that nothing was changed');
});
