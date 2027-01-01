// Round 9336: the last two link-open rows that can be driven with the stub as it stands.
//
//   sc17 "Y with a link open: copy a link that opens this video at the current time (with subtitles on: turn them off
//        first)"
//   sc24 "Z with a link open: skip the playing video and remove it from the queue"
//
// Y is read from the note that names the second the link opens at; the stub puts the video at 1:01, so the note has to
// name 1:01 and not some other second. Z is read from the queue the video was just added to: E puts it in, Z takes it
// out and says so.
//
// Not covered here, and said plainly rather than implied: sc12 ( , and . to the previous / next saved moment) needs the
// app's own clock to move between the two moments and this stub cannot move it yet; sc13 (Ctrl+V) and sc22 (Q find in
// queue) are not driven either.
const assert = require('node:assert/strict');
const { stubYouTube } = require('./youtube-stub-9332.cjs');

require('./round538-harness.cjs')(async ({ p, c, boot, origin }) => {
  // Round 17366 (w13): this guard read the note for Y and nothing else, so a copy that said "Link copied - opens at
  // 1:01" with the clipboard untouched passed it - measured, with navigator.clipboard.writeText made a no-op and the
  // note left exactly as the app writes it. The clipboard is read here, and the second the note names is the second
  // the link carries. The page-error check the harness makes after this callback was skipped too, because the file
  // ended in process.exit(0); that call is gone.
  await c.grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
  await boot();
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.evaluate(() => {
    const li = document.getElementById('linkInput');
    li.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    document.getElementById('loadBtn').click();
  });
  await stubYouTube(p, { currentTime: 60, duration: 200 });
  const press = async (k) => {
    await p.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
    await p.keyboard.press(k);
    await p.waitForTimeout(900);
  };
  const note = () => p.evaluate(() => {
    const t = document.getElementById('vpToast');
    return t && !t.hidden ? t.textContent.trim() : '';
  });
  const waitFor = async (re, tries = 10) => {
    let n = await note();
    for (let i = 0; i < tries && !re.test(n); i++) { await p.waitForTimeout(700); n = await note(); }
    return n;
  };

  const clipboard = () => p.evaluate(async () => {
    try { return await navigator.clipboard.readText(); } catch (e) { return 'unreadable: ' + ((e && e.name) || e); }
  });
  const MARK = 'w13-marker-before-the-copy';
  await p.evaluate((m) => navigator.clipboard.writeText(m), MARK);

  const time = await p.evaluate(() => (document.getElementById('timeLabel') || {}).textContent);
  assert.match(time, /^1:0\d /, 'the stub put the video just past a minute: ' + time);

  // sc17 "Y with a link open: copy a link that opens this video at the current time"
  await press('y');
  const copied = await waitFor(/link copied/i);
  assert.match(copied, /link copied/i, 'Y copies the link: ' + copied);
  assert.match(copied, /1:0\d/, 'and the note names the second the video is at: ' + copied);
  const mm = copied.match(/(\d+):(\d\d)/);
  const secs = Number(mm[1]) * 60 + Number(mm[2]);
  const clip = await clipboard();
  assert.notEqual(clip, MARK, 'the copy replaced what was on the clipboard: ' + JSON.stringify(clip));
  assert.match(clip, /v=dQw4w9WgXcQ/, 'the clipboard holds the video the note is about: ' + JSON.stringify(clip));
  assert.match(clip, new RegExp('[?&]from=' + secs + '\\b'), 'and it opens at the second the note names (' + mm[0] + ' = ' + secs + ' s): ' + JSON.stringify(clip));

  // sc24 "Z with a link open: skip the playing video and remove it from the queue"
  await press('e');
  const queued = await waitFor(/in the queue/i);
  assert.match(queued, /1 in the queue/i, 'E put the video in the queue first: ' + queued);
  await press('z');
  const removed = await waitFor(/removed from the queue/i);
  assert.match(removed, /removed from the queue/i, 'Z takes it out again: ' + removed);

  // The queue rows E and Z name are not read here: the watch queue this stub fills has no element on this surface,
  // and pretending otherwise would be a claim this file cannot check. The note is what is asserted for them.
  console.log('Round 9336: Y said "' + copied + '" (clipboard ' + JSON.stringify(clip) + '), E said "' + queued.split('Undo')[0].trim() + '", Z said "' + removed.split('Undo')[0].trim() + '"');
});
