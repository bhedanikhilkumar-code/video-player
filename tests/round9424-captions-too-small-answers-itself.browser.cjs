// Round 9424: "captions too small" answers with the size control that applies here.
//
// The phrase is a person saying the text is hard to read, and it returned no rows at all. Two size controls can be the
// answer - the size of a subtitle file's line, and the size of the video's own captions - so one row reads which of
// them is on screen and names it, rather than offering both and making the person guess. With an own subtitle file
// over the video's captions, the row says which of the two they are looking at.
const assert = require('node:assert/strict');
const path = require('node:path');
const { stubYouTube } = require('./youtube-stub-9332.cjs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();

  const note = () => p.evaluate(() => { const t = document.getElementById('vpToast'); return t ? t.textContent : ''; });
  const pick = async (q) => {
    const open = await p.evaluate(() => { const d = document.getElementById('vpPal'); return !!(d && d.open); });
    if (!open) { await p.evaluate(() => document.getElementById('palBtn').click()); await p.waitForTimeout(500); }
    await p.evaluate((qq) => { const i = document.getElementById('vpPalIn'); i.value = qq; i.dispatchEvent(new Event('input', { bubbles: true })); }, q);
    await p.waitForTimeout(400);
    const top = await p.evaluate(() => {
      const rows = Array.from(document.querySelectorAll('#vpPalList [role="option"], #vpPalList li, #vpPalList button'));
      return rows.length ? rows[0].textContent.replace(/[☆\s]+/g, ' ').trim() : '';
    });
    assert.match(top, /^Captions too small/, 'typing "' + q + '" finds the answer row first: ' + top);
    await p.evaluate(() => {
      const rows = Array.from(document.querySelectorAll('#vpPalList [role="option"], #vpPalList li, #vpPalList button'));
      rows[0].click();
    });
    await p.waitForTimeout(500);
    return note();
  };
  const clear = async () => { await p.waitForTimeout(4800); };

  // 1. Nothing on screen to size.
  assert.match(await pick('captions too small'), /Nothing is on screen to size yet\. Turn CC on for the video's own captions, or load a subtitle file\./, 'nothing on screen says so');
  await clear();

  // 2. A local file with its own subtitle file: that file's line is what is on screen.
  await p.locator('#lpFile').setInputFiles(path.join(__dirname, 'round9377-three-second-silence.mp4'));
  await p.waitForFunction(() => lpVideo.readyState >= 2);
  await p.waitForTimeout(400);
  await p.locator('#lpSubFile').setInputFiles(path.join(__dirname, 'f6-sync.vtt'));
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); const t = v && v.querySelector('track'); return !!(t && t.track && t.track.cues && t.track.cues.length); });
  await p.waitForTimeout(600);
  assert.match(await pick('subtitles too small'), /The subtitles here are the file you loaded\. Subtitle size in the Subtitles panel sets how big they are\./, 'a loaded subtitle file names the panel row');
  await clear();

  // 3. A YouTube video with its own captions on: the caption size chip is the one.
  await boot();
  await p.evaluate(() => {
    document.getElementById('linkInput').value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    document.getElementById('loadBtn').click();
  });
  await stubYouTube(p);
  await p.locator('#ccBtn').click();
  await p.waitForTimeout(500);
  assert.match(await pick('captions too small'), /The video's own captions are showing\. Caption size sets how big they are\./, 'the video captions name the caption size chip');
  await clear();

  // 4. An own subtitle file on YouTube: that line is what is on screen.
  await p.locator('#subFile314').setInputFiles(path.join(__dirname, 'f6-sync.vtt'));
  await p.waitForTimeout(900);
  assert.match(await pick('captions too small'), /Your own subtitle file is on screen over the video's captions\. Own subtitle size sets how big that line is\./, 'with both loaded it names the one on screen');
  await clear();

  // 5. The same file with the video's captions off: still the own file, without the "over the captions" clause.
  await p.locator('#ccBtn').click();
  await p.waitForTimeout(500);
  assert.match(await pick('captions too small'), /Your own subtitle file is showing\. Own subtitle size sets how big its line is\./, 'with only the own file it names that one');

  console.log('Round 9424: "captions too small" answers with the size control that applies here');
  process.exit(0);
});
