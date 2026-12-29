// Round 9361: "Every video in the list is added to your queue (up to the 50-video queue limit)."
//
// The 50 is the part a person can be misled by, so it is driven rather than read out of the code: the queue is filled to
// fifty with real rows, one more video is opened, and the key that adds to the queue is pressed. The queue must stay at
// fifty and the app must say why - a silent refusal would leave the person thinking it was added.
const assert = require('node:assert/strict');
const { stubYouTube } = require('./youtube-stub-9332.cjs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 844 });
  // Fifty rows in the live store, the way the queue keeps them.
  await p.evaluate(() => {
    const ids = [];
    for (let i = 0; i < 50; i++) ids.push({ id: ('q' + String(i).padStart(10, '0')).slice(0, 11), title: 'Queued ' + i });
    const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    lib.queue = ids;
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
  });
  await boot();
  const filled = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue.length);
  assert.equal(filled, 50, 'the queue starts full at fifty (' + filled + ')');

  await p.evaluate(() => {
    const li = document.getElementById('linkInput');
    li.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    document.getElementById('loadBtn').click();
  });
  await stubYouTube(p);
  await p.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
  await p.keyboard.press('e');
  await p.waitForTimeout(900);

  const after = await p.evaluate(() => {
    const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    const t = document.getElementById('vpToast');
    return { queue: (lib.queue || []).length, note: t && !t.hidden ? t.textContent.trim() : '' };
  });
  assert.equal(after.queue, 50, 'and it is still fifty after another video asks to join (' + after.queue + ')');
  assert.ok(after.note.length > 0, 'the app says something rather than refusing in silence ("' + after.note + '")');

  console.log('Round 9361: the queue held at 50 and the app said "' + after.note.split('Undo')[0].trim() + '"');
  process.exit(0);
});
