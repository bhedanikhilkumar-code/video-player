// Round 9413: a caption line on screen can be copied, and the chip says what it copies.
//
// Round 9412 found "copy subtitles" returning nothing in the finder and named the reason: there was no control
// that copied caption text, so no keyword could lead to one. This pins the control: it copies the line the video
// is showing right now, from the same <track> the captions are drawn from, and it answers for itself when there is
// nothing on screen - between two lines, with subtitles off, and with no subtitle file loaded at all.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.locator('#lpFile').setInputFiles(path.join(__dirname, 'round9377-three-second-silence.mp4'));
  await p.waitForFunction(() => lpVideo.readyState >= 2);
  await p.waitForTimeout(400);

  const btn = p.locator('#lpSubCopy9412');
  assert.equal(await btn.count(), 1, 'the Subtitles panel carries the copy chip');
  assert.ok(await btn.isVisible(), 'and it is on screen');
  assert.match(await btn.textContent(), /^Copy caption on screen$/, 'the chip names what it copies');
  assert.match(await btn.getAttribute('aria-label'), /one line, not the whole subtitle file/,
    'and says it is one line, not the whole file: ' + await btn.getAttribute('aria-label'));

  await p.evaluate(() => {
    window.__cp = [];
    navigator.clipboard.writeText = (x) => { window.__cp.push(x); return Promise.resolve(); };
  });
  const copied = () => p.evaluate(() => window.__cp);
  // Notes queue behind one another (round 9283), so wait for the one this click earns rather than for a fixed time.
  const waitNote = async (re, why) => {
    try {
      await p.waitForFunction((src) => new RegExp(src).test((document.getElementById('vpToast') || {}).textContent || ''),
        re.source, { timeout: 8000 });
    } catch (e) {
      const seen = await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
      assert.fail(why + ' (the note said: ' + seen + ')');
    }
  };

  // No subtitle file yet.
  await btn.click();
  await p.waitForTimeout(300);
  assert.deepEqual(await copied(), [], 'nothing is copied without a subtitle file');
  await waitNote(/Load a subtitle file first\./, 'the chip says what to do first, in the words the own-subtitle row already uses');

  await p.locator('#lpSubFile').setInputFiles(path.join(__dirname, 'f6-sync.vtt'));
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); const t = v && v.querySelector('track'); return !!(t && t.track && t.track.cues && t.track.cues.length); });
  await p.waitForTimeout(600);

  // Inside the cue (0.5 - 1.5 s): the line the browser is drawing.
  await p.evaluate(() => { lpVideo.currentTime = 1.0; });
  await p.waitForTimeout(500);
  await btn.click();
  await p.waitForTimeout(300);
  assert.deepEqual(await copied(), ['hello'], 'the caption on screen lands on the clipboard');
  await waitNote(/Copied: hello/, 'and the note says what was copied');

  // Between two lines: nothing is on screen, so nothing is copied.
  await p.evaluate(() => { window.__cp.length = 0; lpVideo.currentTime = 3.0; });
  await p.waitForTimeout(500);
  await btn.click();
  await p.waitForTimeout(300);
  assert.deepEqual(await copied(), [], 'a gap between lines copies nothing');
  await waitNote(/No subtitle line on screen right now\./, 'and says why, in the own-subtitle row\'s words');

  // Subtitles off: the track is still loaded, but the browser draws nothing.
  await p.evaluate(() => { window.__cp.length = 0; lpVideo.currentTime = 1.0; });
  await p.waitForTimeout(400);
  await p.locator('#lpSubOff').click();
  await p.waitForTimeout(500);
  await btn.click();
  await p.waitForTimeout(300);
  assert.deepEqual(await copied(), [], 'subtitles off copies nothing');
  await waitNote(/No subtitle line on screen right now\./, 'and says the same thing with captions off');

  // The finder: the phrase that had no row at all in round 9412 now leads to this control, first.
  await p.evaluate(() => document.getElementById('palBtn').click());
  await p.waitForTimeout(500);
  await p.evaluate(() => { const i = document.getElementById('vpPalIn'); i.value = 'copy subtitles'; i.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.waitForTimeout(400);
  const top = await p.evaluate(() => {
    const rows = Array.from(document.querySelectorAll('#vpPalList [role="option"], #vpPalList li, #vpPalList button'));
    return rows.length ? rows[0].textContent.replace(/[☆\s]+/g, ' ').trim() : '';
  });
  assert.match(top, /^Copy caption on screen/, 'typing "copy subtitles" finds the copy chip first: ' + top);

  assert.deepEqual(errors, []);
  console.log('Round 9413: the caption on screen can be copied, and the chip says what it copies');
  process.exit(0);
});
