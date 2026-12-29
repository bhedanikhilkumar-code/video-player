// Round 8415 (worker 4): the lyrics card's remaining runtime chips say why they are disabled.
//
// Auto lyrics needs a video. Copy this line and the two nudge chips need the lines synced first, and the card already
// says that in its own toast, so the reason uses the same words rather than a second way of saying it. The ratchet in
// round 8413 comes down by four in the same commit.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(1600);
  const FIXED = ['lyricsAutoBtn'];
  const SYNC = ['lyrLineBtn', 'lyrNudgeBack', 'lyrNudgeFwd'];
  const read = (ids) => p.evaluate((ids) => {
    const out = {};
    ids.forEach((id) => {
      const c = document.getElementById(id);
      if (!c) { out[id] = { missing: true }; return; }
      const ref = c.getAttribute('aria-describedby');
      out[id] = { disabled: !!c.disabled, said: ref ? ((document.getElementById(ref) || {}).textContent || '').trim() : '' };
    });
    return out;
  }, ids);
  const all = () => read(FIXED.concat(SYNC));

  const before = await all();
  FIXED.concat(SYNC).forEach((id) => {
    assert.equal(before[id].missing, undefined, id + ' is in the card once it has painted');
    assert.equal(before[id].disabled, true, id + ' is disabled with nothing open');
    assert.equal(before[id].said, 'Load a video first.', id + ' must name the missing step, got "' + before[id].said + '"');
  });

  const mid = await p.evaluate(async (ids) => {
    const b = document.getElementById('lyricsBox');
    b.disabled = false;
    b.value = '';
    b.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 200));
    const out = {};
    ids.forEach((id) => {
      const c = document.getElementById(id);
      const ref = c.getAttribute('aria-describedby');
      out[id] = { disabled: !!c.disabled, said: ref ? ((document.getElementById(ref) || {}).textContent || '').trim() : '' };
    });
    b.disabled = true;
    b.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 200));
    return out;
  }, FIXED.concat(SYNC));

  assert.equal(mid.lyricsAutoBtn.said, 'Load a video first.', 'Auto lyrics still waits on a video, got "' + mid.lyricsAutoBtn.said + '"');
  SYNC.forEach((id) => {
    assert.equal(mid[id].said, 'Sync the lyrics first (Auto lyrics or Sync lines).',
      id + ' must name the sync step once a box is open, got "' + mid[id].said + '"');
  });

  console.log('  nothing open: ' + before.lyrLineBtn.said + ' | box open, unsynced: ' + mid.lyrLineBtn.said);
  console.log('PASS: Auto lyrics names the missing video, and Copy this line with the two nudge chips name the sync step once the box is open, across ' + (FIXED.length + SYNC.length) + ' runtime chips');
});
