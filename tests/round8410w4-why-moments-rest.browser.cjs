// Round 8410 (worker 4): the rest of the Saved moments row says why it is disabled, with the sentence the row's
// other five chips already use.
//
// Clear all moments, the two shift chips, Random moment and Copy moments link all read the video's moment count, so
// they are shut in the same two situations as the chips beside them: nothing loaded, and a video with no moments.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(1600);
  const IDS = ['markClearBtn', 'markShiftBackBtn', 'markShiftFwdBtn', 'markRandBtn', 'markLinkBtn299'];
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
    assert.equal(before[id].missing, undefined, id + ' is in the card');
    assert.equal(before[id].disabled, true, id + ' is disabled while no video is loaded');
    assert.equal(before[id].said, 'Load a video first.', id + ' must name the missing step, got "' + before[id].said + '"');
  });

  const after = await p.evaluate(async (ids) => {
    const v = document.getElementById('lpVideo');
    v.hidden = false;   // what the load path does when a file opens
    document.getElementById('markList').textContent = 'repaint';   // the repaint the card's watcher sees
    await new Promise((r) => setTimeout(r, 200));
    const out = {};
    ids.forEach((id) => {
      const c = document.getElementById(id);
      const ref = c.getAttribute('aria-describedby');
      out[id] = { disabled: !!c.disabled, said: ref ? ((document.getElementById(ref) || {}).textContent || '').trim() : '' };
    });
    v.hidden = true;
    document.getElementById('markList').textContent = '';
    await new Promise((r) => setTimeout(r, 200));
    return out;
  }, IDS);

  IDS.forEach((id) => {
    assert.equal(after[id].disabled, true, id + ' is still disabled with a video open and no moments');
    assert.equal(after[id].said, 'Save a moment first.', id + ' must name the chip that makes the reason go away, got "' + after[id].said + '"');
  });

  const back = await read();
  IDS.forEach((id) => {
    assert.equal(back[id].said, 'Load a video first.', id + ' goes back to the missing-step words when the video closes, got "' + back[id].said + '"');
  });

  console.log('  nothing loaded: ' + before.markClearBtn.said + ' | video, no moments: ' + after.markClearBtn.said);
  console.log('PASS: the rest of the Saved moments row names the missing step with no video and names Save this moment once a video is open with no moments, across ' + IDS.length + ' chips');
});
