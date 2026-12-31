// Round 14695 (w16): the corrupt-store notice ended "Import a backup to bring it back.", and no backup carries a
// recovered copy - the backup screen says so itself. Round 14684 gave the copy a real way back on the storage card.
// The guard holds the durable fact: the notice names that way back, and it no longer sends the person to a backup.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tags.v1', '"just a string"'); });
  // Lane w2, guard triage: this read the notice after a fixed 2500 ms sleep, and the app clears a note's words shortly
  // after showing it - a loaded box could read an empty toast and call the notice missing. Every note this load writes is
  // recorded as it passes; a notice that is never written still fails, which is what this guard is for.
  await p.addInitScript(() => {
    window.__notes14695 = [];
    setInterval(() => {
      const t = document.getElementById('vpToast');
      const s = t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '';
      if (s && window.__notes14695.indexOf(s) < 0) window.__notes14695.push(s);
    }, 20);
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 20000 });
  await p.waitForFunction(() => (window.__notes14695 || []).some((s) => /manage app storage|put it back/i.test(s)), null, { timeout: 12000, polling: 100 }).catch(() => {});
  const notice = await p.evaluate(() => ((window.__notes14695 || []).filter((s) => /manage app storage|put it back/i.test(s))[0]) || '');
  assert.ok(/manage app storage|put it back/i.test(notice), 'the notice names the storage card way back, got ' + JSON.stringify(notice.slice(0, 160)));
  assert.ok(!/import a backup/i.test(notice), 'and no longer sends the person to a backup, got ' + JSON.stringify(notice.slice(0, 160)));
  console.log('PASS the corrupt-store notice names the way back that exists');
});
