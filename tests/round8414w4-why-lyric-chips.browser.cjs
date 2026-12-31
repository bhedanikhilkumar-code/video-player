// Round 8414 (worker 4): the two chips the lyrics card builds for itself say why they are disabled.
//
// Show on video and Big line need a video; Sync lines needs a video and lines to sync. They are created by the card at
// runtime, so the earlier rounds' selectors never matched them and they were the only controls in that card with no
// reason. The ratchet in round 8413 comes down by two in the same commit.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(1600);
  const IDS = ['lyricsBigBtn', 'lyricsSyncBtn'];
  const read = () => p.evaluate((ids) => {
    const out = {};
    ids.forEach((id) => {
      const c = document.getElementById(id);
      if (!c) { out[id] = { missing: true }; return; }
      const ref = c.getAttribute('aria-describedby');
      out[id] = { disabled: !!c.disabled, said: ref ? ((document.getElementById(ref) || {}).textContent || '').trim() : '' };
    });
    return out;
  }, IDS);

  const before = await read();
  IDS.forEach((id) => {
    assert.equal(before[id].missing, undefined, id + ' is in the card once it has painted');
    assert.equal(before[id].disabled, true, id + ' is disabled with nothing open');
    assert.equal(before[id].said, 'Load a video first.', id + ' must name the missing step, got "' + before[id].said + '"');
  });

  // the box opens with no words: Big line still waits on a video, Sync lines now waits on the words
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
  }, IDS);
  assert.equal(mid.lyricsBigBtn.said, 'Load a video first.', 'Big line still waits on a video, got "' + mid.lyricsBigBtn.said + '"');
  assert.equal(mid.lyricsSyncBtn.said, 'Type your lyrics first.', 'Sync lines now waits on the words, got "' + mid.lyricsSyncBtn.said + '"');

  console.log('  nothing open: ' + before.lyricsSyncBtn.said + ' | box open, empty: ' + mid.lyricsSyncBtn.said);
  console.log('PASS: Big line names the missing video and Sync lines names the words once the box is open, across ' + IDS.length + ' runtime-built chips');
});
