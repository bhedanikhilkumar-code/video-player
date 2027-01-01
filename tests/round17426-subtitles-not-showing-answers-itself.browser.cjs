// Round 9416: "subtitles not showing" answers with the state the app can see.
//
// The phrase is a person with a problem, not a person looking for a switch, and it returned no rows at all. One finder
// row answers it now, and the answer is the state the app can actually see: a file loaded with subtitles switched off,
// no file loaded at all, captions on with nothing on screen at this moment, or a YouTube video whose own captions this
// app has no way to see - where it cannot tell, it says so instead of sending the person to one of two switches.
const assert = require('node:assert/strict');
const path = require('node:path');
const { stubYouTube } = require('./youtube-stub-9332.cjs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();

  const note = () => p.evaluate(() => { const t = document.getElementById('vpToast'); return t ? t.textContent : ''; });
  const openPalette = async (q) => {
    const open = await p.evaluate(() => { const d = document.getElementById('vpPal'); return !!(d && d.open); });
    if (!open) { await p.evaluate(() => document.getElementById('palBtn').click()); await p.waitForTimeout(500); }
    await p.evaluate((qq) => { const i = document.getElementById('vpPalIn'); i.value = qq; i.dispatchEvent(new Event('input', { bubbles: true })); }, q);
    await p.waitForTimeout(400);
    return p.evaluate(() => {
      const rows = Array.from(document.querySelectorAll('#vpPalList [role="option"], #vpPalList li, #vpPalList button'));
      return rows.length ? rows[0].textContent.replace(/[☆\s]+/g, ' ').trim() : '';
    });
  };
  const pick = async (q) => {
    const top = await openPalette(q);
    assert.match(top, /^Subtitles not showing/, 'typing "' + q + '" finds the answer row first: ' + top);
    await p.evaluate(() => {
      const rows = Array.from(document.querySelectorAll('#vpPalList [role="option"], #vpPalList li, #vpPalList button'));
      rows[0].click();
    });
    await p.waitForTimeout(500);
    return note();
  };
  const clear = async () => { await p.waitForTimeout(4700); };

  // 1. Nothing open at all.
  assert.match(await pick('subtitles not showing'), /Load a video first, then add its subtitles\./, 'nothing open says to open a video first');
  await clear();

  // 2. A local file with no subtitle file.
  await p.locator('#lpFile').setInputFiles(path.join(__dirname, 'round9377-three-second-silence.mp4'));
  await p.waitForFunction(() => lpVideo.readyState >= 2);
  await p.waitForTimeout(400);
  assert.match(await pick('captions not showing'), /No subtitle file is loaded for this file\. Load one, and its lines appear over the video\./, 'a local file with no subtitle file says so');
  await clear();

  // 3. The file loaded and captions on: nothing is wrong, and the answer says what a blank screen means.
  await p.locator('#lpSubFile').setInputFiles(path.join(__dirname, 'f6-sync.vtt'));
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); const t = v && v.querySelector('track'); return !!(t && t.track && t.track.cues && t.track.cues.length); });
  await p.waitForTimeout(600);
  assert.match(await pick('subtitles not showing'), /Subtitles are on and the file is loaded\. If the screen is blank, this part of the video has no line in the file\./, 'captions on and loaded says what a blank screen means');
  // That answer is about a non-problem, so it must not sit there: the note clears itself, and the sentence is
  // conditional, so it stays true even if a line appears while it is up.
  await p.waitForFunction(() => { const t = document.getElementById('vpToast'); return !t || !t.classList.contains('show'); }, null, { timeout: 6000 });
  // Round 17394 (w13): `assert.ok(true, ...)` asserted nothing; the waitForFunction above is the check, and it throws
  // on timeout. The no-op line is gone rather than left looking like coverage.
  await clear();

  // 4. Switched off: the answer names that, not the file.
  await p.locator('#lpSubOff').click();
  await p.waitForTimeout(400);
  assert.match(await pick('subtitles not showing'), /A subtitle file is loaded, but subtitles are switched off\. Turn them back on to see them\./, 'switched off is named as the state');
  await clear();

  // 5. A YouTube video with no own subtitle file: the app cannot see whether the video has captions, and says so.
  await boot();
  await p.evaluate(() => {
    document.getElementById('linkInput').value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    document.getElementById('loadBtn').click();
  });
  await stubYouTube(p);
  assert.match(await pick('subtitles not showing'), /No subtitle file is loaded here, and this app cannot see whether the video has captions of its own\. Turn CC on and check\./, 'a YouTube video says the app cannot see its own captions');

  console.log('Round 9416: "subtitles not showing" answers with the state the app can see');
  process.exit(0);
});
