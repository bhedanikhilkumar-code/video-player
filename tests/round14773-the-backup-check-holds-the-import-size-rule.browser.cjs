// Check a backup and Import backup sit on the same storage card and must judge the same file the same way. Import refuses
// anything over 10 MB with "That backup is larger than 10 MB, so this app cannot import it."; Check a backup had no size
// rule and printed the positive summary for a file that cannot come back. The guard holds the size sentence for an
// oversized backup, the normal summary for a small valid one, and that a bad file replaces the summary on screen instead
// of leaving the old line behind.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();

  const feed = (name, text) => p.evaluate(async ([nm, tx]) => {
    const inp = document.getElementById('libCheckFile');
    const msg = document.getElementById('libBackupMsg');
    if (!inp || !msg) return { err: 'the storage card is not on the page' };
    const before = msg.textContent;
    const dt = new DataTransfer();
    dt.items.add(new File([tx], nm, { type: 'application/json' }));
    inp.files = dt.files;
    inp.dispatchEvent(new Event('change', { bubbles: true }));
    for (let i = 0; i < 120; i++) {
      if (msg.textContent !== before) break;
      await new Promise((r) => setTimeout(r, 100));
    }
    return { text: String(msg.textContent || '').replace(/\s+/g, ' ').trim(), before: String(before || '').replace(/\s+/g, ' ').trim() };
  }, [name, text]);

  const GOOD = JSON.stringify({
    app: 'hd-video-player',
    exportedAt: 1766875200000,
    queue: [{ id: 'a1', title: 'A one', url: 'https://example.test/a1' }],
    favourites: [{ id: 'b1', title: 'B one', url: 'https://example.test/b1' }],
    later: [],
    playlists: [],
  });
  // A real backup shape, over the import's 10 MB rule.
  const BIG = '{"app":"hd-video-player","exportedAt":1766875200000,"queue":[],"favourites":[],"later":[],"playlists":[],"pad":"'
    + 'x'.repeat(11 * 1024 * 1024) + '"}';

  // 1. A small valid backup still gets its normal summary - the old behaviour is not broken.
  const good1 = await feed('video-player-backup-2026-12-27.json', GOOD);
  assert.ok(!good1.err, good1.err || '');
  assert.ok(good1.text.length > 10, 'a small valid backup gets a summary, got ' + JSON.stringify(good1.text));
  assert.ok(!/10 MB/.test(good1.text), 'a small valid backup is not refused for size, got ' + JSON.stringify(good1.text));
  assert.ok(!/could not be read/i.test(good1.text), 'a small valid backup is read, got ' + JSON.stringify(good1.text));

  // 2. A backup-shaped file over 10 MB gets the import's own sentence, and the positive summary does not survive it.
  const big = await feed('video-player-backup-big.json', BIG);
  assert.ok(/10 MB/.test(big.text), 'an oversized backup is refused with the size sentence, got ' + JSON.stringify(big.text));
  assert.notEqual(big.text, good1.text, 'the positive summary is replaced by the refusal, got ' + JSON.stringify(big.text));

  // 3. The good file still works afterwards, with the same summary as before.
  const good2 = await feed('video-player-backup-2026-12-27.json', GOOD);
  assert.equal(good2.text, good1.text, 'a good backup reads the same after a refusal, got ' + JSON.stringify(good2.text));

  // 4. A file that is not a backup at all, with a wrong extension, also replaces the summary instead of leaving it.
  const wrong = await feed('my-notes.txt', 'these are my notes, not a backup');
  assert.notEqual(wrong.text, good2.text, 'a wrong file replaces the summary on screen, got ' + JSON.stringify(wrong.text));
  assert.ok(/could not be read|not a backup/i.test(wrong.text), 'a wrong file says it cannot be read, got ' + JSON.stringify(wrong.text));

  console.log('PASS Check a backup holds the import size rule for an oversized file, keeps its summary for a good one, and never leaves an old summary on screen');
});
