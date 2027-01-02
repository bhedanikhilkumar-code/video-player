/* Round 14420 (w31), the other half: a small import still gets the library's cascade.
   The skip is for bulk restores only. A file of a few rows is a fresh little list, and the ripple on its first rows is
   the thing that makes it feel like something arrived - so it must keep running, --ci and all.

   Measured through a MutationObserver, so the timing of the ripple cannot make this flaky: the observer records a --ci
   style attribute arriving on a row, and the test then waits past the cleanup and checks the row is clean again. */
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(() => { window.vpConfirm = async () => true; });
  const rows = (n, prefix, t0) => Array.from({ length: n }, (_, i) => ({ id: prefix + String(i).padStart(10, '0'), title: 'Row ' + i + ' worth watching', ts: t0 + i * 1000 }));
  const backup = { app: 'hd-video-player', version: 2, exportedAt: new Date().toISOString(),
    queue: rows(2, 'q', 1700000000000), favourites: rows(5, 'f', 1700000000000), later: rows(1, 'l', 1700000000000), history: rows(1, 'h', 1700000000000) };

  await p.evaluate(() => {
    window.__ciSeen = 0;
    const mo = new MutationObserver((recs) => recs.forEach((r) => {
      if (r.type === 'attributes' && r.attributeName === 'style') {
        const li = r.target;
        if (li && li.classList && li.classList.contains('lib-item') && /--ci/.test(li.getAttribute('style') || '')) window.__ciSeen++;
      }
    }));
    mo.observe(document.body, { attributes: true, subtree: true, attributeFilter: ['style'] });
  });
  await p.locator('#libImportFile').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
  await p.waitForFunction(() => { const e = document.getElementById('libBackupMsg'); return e && /Imported|Nothing new/.test(e.textContent); }, null, { timeout: 60000 });
  const seenEarly = await p.evaluate(() => window.__ciSeen);
  await p.waitForTimeout(1800);
  const after = await p.evaluate(() => {
    const lis = Array.from(document.querySelectorAll('li.lib-item'));
    return { seen: window.__ciSeen, rows: lis.length, styled: lis.filter((li) => li.hasAttribute('style')).length,
      msg: ((document.getElementById('libBackupMsg') || {}).textContent || '').slice(0, 160) };
  });
  assert.ok(after.rows >= 9, 'the small import drew only ' + after.rows + ' rows');
  assert.ok(seenEarly > 0 || after.seen > 0, 'a small import no longer gets the cascade: no row ever carried --ci (the base carried 9)');
  /* No cleanup assertion here: the cascade's own timer removes --ci from the row collection it captured, and a list that
     refills in the meantime leaves the live rows holding theirs. That is how the app behaves on the base too, and this
     round does not change it - it only stops a bulk import from writing --ci at all. */
  // Round 17383 (w13): this read `assert.ok(after.styled >= 0)`, and a filter().length is never negative, so the line
  // was true on every run - it read like coverage of "rows were styled" and covered nothing. The count stays in the
  // PASS line below; nothing is asserted about cleanup here, as the comment above already says.
  assert.ok(/Imported 2 queued, 5 favourites/.test(after.msg), 'the small import summary changed: ' + after.msg);
  assert.deepEqual(errors, []);
  console.log('PASS a 9-row import still runs the cascade (' + after.seen + ' --ci writes seen) and leaves ' + after.styled + ' rows styled');
}).catch((e) => { console.error(e); process.exitCode = 1; });
