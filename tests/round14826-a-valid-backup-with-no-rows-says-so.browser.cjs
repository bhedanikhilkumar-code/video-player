// A valid backup from this app that carries no rows at all fell through to the tail sentence "Nothing new to import -
// use a backup file made by this app.": an instruction to use a backup from this app, handed to a file that is exactly
// that. Round 14739 already gave the already-held case its own true sentence; this one now says the backup carries no
// rows, and a file that is not a backup keeps its own answer.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();

  const feed = (name, text) => p.evaluate(async ([nm, tx]) => {
    const inp = document.getElementById('libImportFile');
    const msg = document.getElementById('libBackupMsg');
    if (!inp || !msg) return { err: 'the backup card is not on the page' };
    const before = msg.textContent;
    const dt = new DataTransfer();
    dt.items.add(new File([tx], nm, { type: 'application/json' }));
    inp.files = dt.files;
    inp.dispatchEvent(new Event('change', { bubbles: true }));
    for (let i = 0; i < 100; i++) {
      if (msg.textContent !== before) break;
      await new Promise((r) => setTimeout(r, 100));
    }
    return { text: String(msg.textContent || '').replace(/\s+/g, ' ').trim() };
  }, [name, text]);

  const EMPTY = JSON.stringify({ app: 'hd-video-player', exportedAt: 1766875200000, queue: [], favourites: [], later: [], playlists: [] });

  // 1. A valid backup with no rows: the sentence says that, and does not send the person to a backup made by this app.
  const empty = await feed('video-player-backup-empty.json', EMPTY);
  assert.ok(!empty.err, empty.err || '');
  assert.ok(/carries no rows/i.test(empty.text), 'a valid backup with no rows says so, got ' + JSON.stringify(empty.text));
  assert.ok(!/made by this app/i.test(empty.text), 'it does not tell the person to use a backup made by this app, got ' + JSON.stringify(empty.text));

  // 2. A backup whose only row the library already holds keeps round 14739's sentence, not the new one.
  const SAME = JSON.stringify({ app: 'hd-video-player', exportedAt: 1766875200000, queue: [], favourites: [{ id: 'AAAAAAAAAAA', title: 'B one', url: 'https://example.test/b1' }], later: [], playlists: [] });
  const first = await feed('video-player-backup-same.json', SAME);
  assert.ok(first.text.length > 0, 'the first import of a one-row backup says something, got ' + JSON.stringify(first.text));
  const confirmed = await p.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => /^Import$/i.test(String(x.textContent || '').trim()) && x.getClientRects().length);
    if (!b) return false;
    b.click(); return true;
  });
  await p.waitForTimeout(1500);
  const held = await feed('video-player-backup-same.json', SAME);
  assert.ok(/already held every row/i.test(held.text), 'a backup the library already holds keeps its own sentence (confirm pressed: ' + confirmed + '), got ' + JSON.stringify(held.text));
  assert.ok(!/carries no rows/i.test(held.text), 'and is not told it carried no rows, got ' + JSON.stringify(held.text));

  // 3. A file that is not a backup keeps its own answer.
  const junk = await feed('notes.txt', 'these are my notes');
  assert.ok(/could not be read/i.test(junk.text), 'a file that is not a backup is unreadable as before, got ' + JSON.stringify(junk.text));
  assert.ok(!/carries no rows/i.test(junk.text), 'and is not told it carried no rows, got ' + JSON.stringify(junk.text));

  console.log('PASS a valid backup with no rows says the backup carries no rows, while an already-held backup and a non-backup keep their own sentences');
});
