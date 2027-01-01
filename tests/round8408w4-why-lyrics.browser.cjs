// Round 8408 (worker 4): the lyrics card says why its controls are disabled, and says a different thing once the box
// is open but nothing has been typed in it.
//
// Clear lyrics, Save as .lrc and Copy lyrics are disabled by two different conditions: nothing open, and a video open
// with an empty lyrics box. One sentence cannot be true in both, so theirs follows the state. The box and Show on
// video are shut only while nothing is open, so they take the fixed sentence.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(1600);
  const A = ['lyricsBox', 'lyricsShowBtn'];
  const B = ['lyricsClearBtn', 'lyricsLrcBtn', 'lyricsCopyBtn'];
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

  // the box opens and nothing is typed: the box itself is usable, so it carries no reason, while the three controls
  // that need words still do - and now they name the box. Opening the box is the transition the load path makes.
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
    return out;
  }, A.concat(B));
  assert.equal(mid.lyricsBox.disabled, false, 'the box is usable once it is open');
  assert.equal(mid.lyricsBox.said, '', 'an open box carries no reason of its own');
  says(mid, B, 'Type your lyrics first.');
  says(mid, ['lyricsShowBtn'], 'Load a video first.');

  // words typed: nothing in the card needs a reason any more
  const after = await p.evaluate(async (ids) => {
    const b = document.getElementById('lyricsBox');
    b.value = 'la la la';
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
  assert.equal(after.lyricsClearBtn.disabled, false, 'Clear lyrics is usable once the lyrics are typed');
  assert.equal(after.lyricsClearBtn.said, '', 'a usable control keeps no reason, got "' + after.lyricsClearBtn.said + '"');
  // the other two also need a video open, and this harness has no real media, so they stay disabled here - the
  // sentence must then name the missing video rather than the box that already has words in it
  B.forEach((id) => {
    if (after[id].disabled) assert.equal(after[id].said, 'Load a video first.',
      id + ' is waiting on a video once the words are typed, got "' + after[id].said + '"');
    else assert.equal(after[id].said, '', id + ' is usable, so it keeps no reason, got "' + after[id].said + '"');
  });

  const back = await all();
  says(back, B, 'Load a video first.');

  console.log('  nothing open: ' + before.lyricsClearBtn.said + ' | box open, empty: ' + mid.lyricsClearBtn.said + ' | typed: no reason');
  console.log('PASS: the lyrics card names the missing step with nothing open, names the box once it is open and empty, and keeps no reason once the lyrics are typed, across ' + (A.length + B.length) + ' controls');
});
