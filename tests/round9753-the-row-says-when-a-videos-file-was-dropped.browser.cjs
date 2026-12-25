// Round 9753 (w2): this tab keeps a subtitle file for up to five videos. The sixth import dropped the first one's file
// without a word, so coming back to that video looked exactly like a video that never had a file - the generic "stays in
// this tab only" hint and nothing else. The row says what happened now.
//
// Three states in one run, because a message that always shows would pass a single assertion: the dropped video names
// the drop, a video that still holds its file shows its own loaded line, and loading a file again for the dropped video
// replaces the drop sentence with the loaded one.
const assert = require('node:assert/strict');
const fake = require('./fake-player-iframe.cjs');
const path = require('node:path');

const fixture = path.join(__dirname, 'round9748-past-the-end.srt');
const DROPPED = /The subtitle file for this video was dropped/;

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await fake.install(p);
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });

  const loadVideo = async (id) => {
    await p.evaluate((vid) => {
      const i = document.getElementById('linkInput');
      i.value = 'https://www.youtube.com/watch?v=' + vid;
      i.dispatchEvent(new Event('input', { bubbles: true }));
      document.getElementById('loadBtn').click();
    }, id);
    await p.waitForTimeout(2000);
  };
  const row = async () => p.evaluate(() => (document.getElementById('subMsg314') || {}).textContent.replace(/\s+/g, ' ').trim());

  const ids = ['dQw4w9WgXcQ', 'aaaaaaaaaaa', 'bbbbbbbbbbb', 'ccccccccccc', 'ddddddddddd', 'eeeeeeeeeee'];
  for (const id of ids) {
    await loadVideo(id);
    await p.locator('#subFile314').setInputFiles(fixture);
    await p.waitForTimeout(900);
    assert.match(await row(), /Subtitles loaded/, 'the file loaded for ' + id);
  }

  // The first video's file was dropped by the sixth import.
  await loadVideo(ids[0]);
  await p.waitForTimeout(800);
  const dropped = await row();
  assert.match(dropped, DROPPED, 'returning to the dropped video says the file was dropped: ' + dropped);
  assert.doesNotMatch(dropped, /Subtitles loaded/, 'and it does not claim a file is loaded: ' + dropped);

  // A video whose file is still held keeps saying so - the sentence is about the dropped one, not about every video.
  await loadVideo(ids[5]);
  await p.waitForTimeout(800);
  const kept = await row();
  assert.match(kept, /Subtitles loaded/, 'a video that still holds its file shows its loaded line: ' + kept);
  assert.doesNotMatch(kept, DROPPED, 'and is not told its file was dropped: ' + kept);

  // Loading a file again for the dropped video replaces the sentence.
  await loadVideo(ids[0]);
  await p.locator('#subFile314').setInputFiles(fixture);
  await p.waitForTimeout(1000);
  const reloaded = await row();
  assert.match(reloaded, /Subtitles loaded/, 'a new file for that video reads as loaded again: ' + reloaded);
  assert.doesNotMatch(reloaded, DROPPED, 'and the drop sentence is gone: ' + reloaded);

  assert.deepEqual(errors, []);
}).catch((e) => { console.error(e); process.exitCode = 1; });
