// Round 8409 (worker 4): the notes card says why its controls are disabled, and says a different thing once the box
// is open and nothing has been typed in it.
//
// Copy note and Clear note are disabled both when nothing is open and when a video is open with an empty note, so
// their reason follows the state. The box and Add current time are shut only while nothing is open.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(1600);
  const A = ['noteBox', 'noteTimeBtn'];
  const B = ['noteCopyBtn', 'noteClearBtn', 'noteToMarksBtn', 'noteShareBtn'];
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
  const all = () => read(A.concat(B));
  const says = (state, ids, want) => ids.forEach((id) => {
    assert.equal(state[id].missing, undefined, id + ' is in the card');
    assert.equal(state[id].disabled, true, id + ' is disabled in this state');
    assert.equal(state[id].said, want, id + ' must say "' + want + '", got "' + state[id].said + '"');
  });

  const before = await all();
  says(before, A.concat(B), 'Load a video first.');

  const mid = await p.evaluate(async (ids) => {
    const b = document.getElementById('noteBox');
    b.disabled = false;   // the transition the load path makes when a video opens
    b.value = '';
    b.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 200));
    const out = {};
    ids.forEach((id) => {
      const c = document.getElementById(id);
      const ref = c.getAttribute('aria-describedby');
      out[id] = { disabled: !!c.disabled, said: ref ? ((document.getElementById(ref) || {}).textContent || '').trim() : '' };
    });
    return out;
  }, A.concat(B));
  assert.equal(mid.noteBox.disabled, false, 'the box is usable once it is open');
  assert.equal(mid.noteBox.said, '', 'an open box carries no reason of its own');
  says(mid, B, 'Type your note first.');
  // Add current time needs a video, not words, and this harness has no real media: it stays shut and must keep
  // naming the missing video rather than the box
  assert.equal(mid.noteTimeBtn.said, 'Load a video first.', 'Add current time names the video, got "' + mid.noteTimeBtn.said + '"');

  const after = await p.evaluate(async (ids) => {
    const b = document.getElementById('noteBox');
    b.value = 'remember this bit';
    b.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 250));
    const out = {};
    ids.forEach((id) => {
      const c = document.getElementById(id);
      const ref = c.getAttribute('aria-describedby');
      out[id] = { disabled: !!c.disabled, said: ref ? ((document.getElementById(ref) || {}).textContent || '').trim() : '' };
    });
    b.value = '';
    b.dispatchEvent(new Event('input', { bubbles: true }));
    b.disabled = true;
    await new Promise((r) => setTimeout(r, 200));
    return out;
  }, A.concat(B));
  // Copy note and Clear note need only the words, so they are usable here. Times to moments and Copy note with link
  // also need a video, and this harness has no real media, so they stay disabled and must then name the video rather
  // than the box that already has words in it.
  ['noteCopyBtn', 'noteClearBtn'].forEach((id) => {
    assert.equal(after[id].disabled, false, id + ' is usable once the note has words');
    assert.equal(after[id].said, '', id + ' keeps no reason once it is usable, got "' + after[id].said + '"');
  });
  ['noteToMarksBtn', 'noteShareBtn'].forEach((id) => {
    if (after[id].disabled) assert.equal(after[id].said, 'Load a video first.', id + ' is waiting on a video, got "' + after[id].said + '"');
    else assert.equal(after[id].said, '', id + ' is usable, so it keeps no reason, got "' + after[id].said + '"');
  });

  const back = await all();
  says(back, B, 'Load a video first.');

  console.log('  nothing open: ' + before.noteCopyBtn.said + ' | box open, empty: ' + mid.noteCopyBtn.said + ' | words typed: no reason');
  console.log('PASS: the notes card names the missing step with nothing open, names the box once it is open and empty, and keeps no reason once the note has words, across ' + (A.length + B.length) + ' controls');
});
