// Round 9357: "Private viewing is on: videos you open are not added to Recently watched, Continue watching or Watch stats
// until you turn it off. Favourites, queue and Watch later still work. A file you open here does not remember where you
// stopped."
//
// Two halves, and both matter: what it stops recording, and what it must not break. A video opened with it on adds no
// history row and leaves the watch stats empty; a favourite and a queue entry still land; and a local file played to
// eleven seconds writes no remembered position.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { stubYouTube } = require('./youtube-stub-9332.cjs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  const load = async (id) => {
    await p.evaluate((id) => {
      const li = document.getElementById('linkInput');
      li.value = 'https://www.youtube.com/watch?v=' + id;
      document.getElementById('loadBtn').click();
    }, id);
    await stubYouTube(p, { videoId: id });
    await p.waitForTimeout(900);
  };
  const state = () => p.evaluate(() => {
    const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    const stats = JSON.parse(localStorage.getItem('vp-stats.v1') || '{}');
    return {
      hist: (lib.hist || []).length,
      favs: (lib.favs || []).length,
      queue: (lib.queue || []).length,
      statsKeys: Object.keys(stats).length,
      priv: document.getElementById('privChk').checked,
      filePos: localStorage.getItem('vp-lp-pos.v1'),
    };
  });

  await load('dQw4w9WgXcQ');
  const before = await state();
  assert.ok(before.hist >= 1, 'with it off, an opened video is recorded (' + before.hist + ')');

  await p.evaluate(() => { const c = document.getElementById('privChk'); c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); });
  await p.waitForTimeout(600);
  assert.equal((await state()).priv, true, 'the switch is on');

  await load('aaaaaaaaaaa');
  await p.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
  await p.keyboard.press('h');
  await p.keyboard.press('e');
  await p.waitForTimeout(800);
  const during = await state();
  assert.equal(during.hist, before.hist, 'no history row for the video opened while it is on (' + before.hist + ' -> ' + during.hist + ')');
  assert.equal(during.statsKeys, 0, 'and the watch stats stay empty (' + during.statsKeys + ')');
  assert.equal(during.favs, 1, 'a favourite still lands (' + during.favs + ')');
  assert.equal(during.queue, 1, 'and a queue entry still lands (' + during.queue + ')');

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9357-'));
  const A = path.join(dir, 'clip.mp4');
  fs.copyFileSync(path.join(__dirname, 'round9218-thirty-seconds.mp4'), A);
  await p.setInputFiles('#lpFile', [A]);
  await p.waitForFunction(() => document.getElementById('lpVideo').readyState >= 2, null, { timeout: 20000 });
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.muted = true; v.currentTime = 11; v.play().catch(() => {}); });
  await p.waitForTimeout(1500);
  const file = await state();
  assert.equal(file.filePos, null, 'and the file played to 11s remembers no position (' + file.filePos + ')');

  console.log('Round 9357: private viewing kept the history at ' + during.hist + ' and the stats empty while a video was opened, let a favourite and a queue entry through, and wrote no file position');
  process.exit(0);
});
