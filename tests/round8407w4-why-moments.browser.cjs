// Round 8407 (worker 4): the saved-moments card says why its five chips are disabled, and says a different thing when
// there is no video at all.
//
// Copy list, Copy as chapters, Previous, Next and Moments to note are all disabled while the video has no moments -
// and disabled again when nothing is loaded. "Save this moment" is the one chip in that row that stays enabled, so it
// is the control the sentence names once a video is open; with nothing loaded the reason names the missing step.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(1600);
  const IDS = ['markCopyBtn', 'markChapBtn', 'markPrevBtn', 'markNextBtn', 'markNoteBtn339'];
  const read = () => p.evaluate((ids) => {
    const one = (id) => {
      const c = document.getElementById(id);
      if (!c) return { missing: true };
      const ref = c.getAttribute('aria-describedby');
      return { disabled: !!c.disabled, said: ref ? ((document.getElementById(ref) || {}).textContent || '').trim() : '' };
    };
    const out = {};
    ids.forEach((id) => { out[id] = one(id); });
    out.add = one('markAddBtn');
    return out;
  }, IDS);

  const before = await read();
  IDS.forEach((id) => {
    assert.equal(before[id].missing, undefined, id + ' is in the card');
    assert.equal(before[id].disabled, true, id + ' is disabled while no video is loaded');
    assert.ok(/Load a video first/.test(before[id].said), id + ' must name the missing step, got "' + before[id].said + '"');
  });

  // a video is open, and it has no moments yet: the chips stay disabled but the fact has changed, so the sentence has
  // to change with it. The app paints the list on load, which is the mutation the card's watcher sees.
  const after = await p.evaluate(async (ids) => {
    const v = document.getElementById('lpVideo');
    v.hidden = false;   // what the load path does when a file opens
    // the app repaints the moments list on load; that childList change is what the card's watcher sees
    document.getElementById('markList').textContent = 'repaint';
    await new Promise((r) => setTimeout(r, 150));
    const one = (id) => {
      const c = document.getElementById(id);
      const ref = c.getAttribute('aria-describedby');
      return { disabled: !!c.disabled, said: ref ? ((document.getElementById(ref) || {}).textContent || '').trim() : '' };
    };
    const out = {};
    ids.forEach((id) => { out[id] = one(id); });
    out.add = one('markAddBtn');
    v.hidden = true;    // what the close path does when the file is closed
    document.getElementById('markList').textContent = '';
    await new Promise((r) => setTimeout(r, 150));
    return out;
  }, IDS);

  IDS.forEach((id) => {
    assert.equal(after[id].disabled, true, id + ' is still disabled with a video open and no moments');
    assert.ok(/Save a moment first/.test(after[id].said),
      id + ' must name the control that makes the reason go away, got "' + after[id].said + '"');
  });
  assert.equal(after.add.disabled, false, 'Save this moment is the enabled chip the sentence points at');
  assert.equal(after.add.said, '', 'the enabled chip carries no reason of its own');

  const back = await read();
  IDS.forEach((id) => {
    assert.ok(/Load a video first/.test(back[id].said),
      id + ' goes back to the missing-step words when the video is closed, got "' + back[id].said + '"');
  });

  console.log('  nothing loaded: ' + IDS.map((i) => before[i].said).filter((v, i, a) => a.indexOf(v) === i).join(' / '));
  console.log('  video, no moments: ' + IDS.map((i) => after[i].said).filter((v, i, a) => a.indexOf(v) === i).join(' / '));
  console.log('PASS: the saved-moments card names the missing step with no video and names Save this moment once a video is open with no moments, across ' + IDS.length + ' chips');
});
