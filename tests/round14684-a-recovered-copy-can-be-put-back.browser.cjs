// Round 14684 (w16): "A copy was kept" is only true if the copy can come back. The app kept every damaged store as
// vp-corrupt-<store>, the notice said "Import a backup to bring it back.", no backup carries that copy, and nothing read
// a vp-corrupt- key back into its store. The downloaded file now says which store it is, and the storage card's
// recovered row has "Put it back". The guard holds the durable facts: the original bytes come back, the consumed copy
// goes, and a file that does not say which store it is, or does not hold a store, changes nothing.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  const KEY = 'vp-tags.v1', COPY = 'vp-corrupt-vp-tags.v1', RAW = '"just a string"';
  const openCard = async () => {
    await p.evaluate(() => {
      const c = document.getElementById('storageCard298');
      if (c) { c.open = true; c.dispatchEvent(new Event('toggle')); }
    });
    await p.waitForTimeout(600);
  };
  const putBack = async (text, name) => {
    await openCard();
    const clicked = await p.evaluate(() => {
      const rows = document.getElementById('storageRows298');
      if (!rows) return false;
      const b = Array.from(rows.querySelectorAll('button')).find((x) => /Put the recovered copy/.test(x.getAttribute('aria-label') || ''));
      if (!b) return false;
      b.click();
      return true;
    });
    assert.ok(clicked, 'the recovered row offers a way back');
    const input = await p.$('input[data-vp-recovered-for]');
    assert.ok(input, 'the way back asks for a file of its own');
    await input.setInputFiles({ name, mimeType: 'text/plain', buffer: Buffer.from(text, 'utf8') });
    await p.waitForTimeout(1200);
    return p.evaluate(([k, c]) => ({
      store: localStorage.getItem(k),
      copy: localStorage.getItem(c),
      toast: (document.getElementById('vpToast') || {}).textContent ? document.getElementById('vpToast').textContent.replace(/\s+/g, ' ').trim().slice(0, 120) : '',
    }), [KEY, COPY]);
  };

  await p.evaluate(([k, v]) => { localStorage.clear(); localStorage.setItem(k, v); }, [KEY, RAW]);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 20000 });
  await p.waitForTimeout(1800);
  const kept = await p.evaluate((c) => localStorage.getItem(c), COPY);
  assert.equal(kept, RAW, 'the damaged store was kept as a recovered copy, got ' + JSON.stringify(kept));

  // 1. A file that does not say which store it is changes nothing.
  const noHead = await putBack(RAW + '\n', 'plain.txt');
  assert.equal(noHead.store, null, 'a file with no header leaves the store alone, got ' + JSON.stringify(noHead.store));
  assert.equal(noHead.copy, RAW, 'and leaves the recovered copy in place, got ' + JSON.stringify(noHead.copy));
  assert.ok(/does not say which store/i.test(noHead.toast), 'and says why, got ' + JSON.stringify(noHead.toast));

  // 2. A file that says which store it is but carries no bytes changes nothing.
  const empty = await putBack('# video-player-recovered ' + KEY + '\n', 'empty.txt');
  assert.equal(empty.store, null, 'an empty copy leaves the store alone, got ' + JSON.stringify(empty.store));
  assert.equal(empty.copy, RAW, 'and leaves the recovered copy in place, got ' + JSON.stringify(empty.copy));

  // 3. A file that holds a readable store puts it back, and the row it consumed goes.
  const GOOD = JSON.stringify({ 'probe.mp4': ['one'] });
  const good = await putBack('# video-player-recovered ' + KEY + '\n' + GOOD, 'recovered.txt');
  assert.equal(good.store, GOOD, 'the recovered copy is written back under its own key, got ' + JSON.stringify(good.store));
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 20000 });
  await p.waitForTimeout(1500);
  const after = await p.evaluate(([k, c]) => ({ store: localStorage.getItem(k), copy: localStorage.getItem(c) }), [KEY, COPY]);
  assert.equal(after.store, GOOD, 'the store still holds the copy after the reload, got ' + JSON.stringify(after.store));
  assert.equal(after.copy, null, 'and the copy it consumed is gone, got ' + JSON.stringify(after.copy));

  console.log('PASS a recovered copy can be put back, and a file that is not one changes nothing');
});
