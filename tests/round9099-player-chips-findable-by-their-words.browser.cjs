// Round 9099: five chips in the local player print their own words on screen, and the finder rows for them carried
// other words - "Copy current time", "Mute or unmute", "Loop this file", "Copy time left", "Copy time left in
// seconds" all found nothing. Each row carries the words printed on its chip now. The words are read off the page,
// not written into the test, so a chip that is renamed here fails until its row follows.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const IDS = ['lpCopyTimeBtn', 'lpMuteBtn', 'lpLoopFileBtn', 'lpCopyLeftBtn', 'lpCopyLeftSecBtn'];
  await boot();
  await p.waitForTimeout(900);
  await p.evaluate(() => document.activeElement && document.activeElement.blur());
  await p.keyboard.press('Control+k');
  await p.waitForFunction(() => { const i = document.getElementById('vpPalIn'); return i && i.offsetParent !== null; }, null, { timeout: 10000 });

  const out = await p.evaluate((ids) => {
    const i = document.getElementById('vpPalIn');
    const res = [];
    ids.forEach((id) => {
      const el = document.getElementById(id);
      const t = el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : '';
      const aria = el ? (el.getAttribute('aria-label') || '').trim() : '';
      const queries = [t, aria].filter((x, n, a) => x && a.indexOf(x) === n);
      const misses = queries.filter((q) => {
        i.value = q; i.dispatchEvent(new Event('input', { bubbles: true }));
        return ![...document.querySelectorAll('.vp-pal-item')].some((d) => d.getAttribute('data-key') === 'feat:#' + id);
      });
      res.push({ id, printed: t, aria, queries, misses });
    });
    return res;
  }, IDS);

  for (const r of out) {
    assert.ok(r.printed, r.id + ' is on the page with words on it');
    assert.deepEqual(r.misses, [], 'every word this chip prints or announces finds its row: ' + r.id + ' ' + JSON.stringify(r));
  }
  assert.deepEqual(errors, []);
  console.log('PASS the five player chips are findable by the words they print: ' + out.map((r) => r.id + ' "' + r.printed + '"').join(', '));
}).catch((e) => { console.error(e); process.exitCode = 1; });
