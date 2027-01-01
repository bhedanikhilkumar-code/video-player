// This app exports a playlist as an .m3u (round 282) and reads one back through Import playlist (round 284), but the two
// backup chips beside it answered the same file with "That file could not be read. Use a backup file made by this app." -
// a file this app made, refused with a sentence that says it did not come from here. Round 8246 taught Import backup to
// name the playlist chip for a JSON playlist; an .m3u never reached that check because it is not JSON. Both chips now
// name the playlist chip for an .m3u too, with the sentence that is already there, and the JSON playlist and a real
// backup keep their own answers.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();

  const feed = (inputId, name, text, msgId) => p.evaluate(async ([id, nm, tx, mid]) => {
    const inp = document.getElementById(id);
    const msg = document.getElementById(mid);
    if (!inp || !msg) return { err: 'missing #' + id + ' or #' + mid };
    const before = msg.textContent;
    const dt = new DataTransfer();
    dt.items.add(new File([tx], nm, { type: 'text/plain' }));
    inp.files = dt.files;
    inp.dispatchEvent(new Event('change', { bubbles: true }));
    for (let i = 0; i < 120; i++) {
      if (msg.textContent !== before) break;
      await new Promise((r) => setTimeout(r, 100));
    }
    return { text: String(msg.textContent || '').replace(/\s+/g, ' ').trim() };
  }, [inputId, name, text, msgId]);

  const M3U = '#EXTM3U\n#PLAYLIST:Morning\n#EXTINF:210,First song\nhttps://www.youtube.com/watch?v=aaaaaaaaaaa\n#EXTINF:180,Second song\nhttps://youtu.be/bbbbbbbbbbb\n';
  const PLJSON = JSON.stringify({ type: 'playlist', app: 'hd-video-player', name: 'Morning', items: [{ id: 'a1', title: 'A one', url: 'https://example.test/a1' }] });
  const BACKUP = JSON.stringify({ app: 'hd-video-player', exportedAt: 1766875200000, queue: [], favourites: [], later: [], playlists: [] });

  // 1. An .m3u from this app, dropped on Import backup: it names the playlist chip, not "not from this app".
  const m3uImport = await feed('libImportFile', 'morning.m3u', M3U, 'libBackupMsg');
  assert.ok(!m3uImport.err, m3uImport.err || '');
  assert.ok(/Import playlist/i.test(m3uImport.text), 'Import backup names the playlist chip for an .m3u, got ' + JSON.stringify(m3uImport.text));
  assert.ok(!/Use a backup file made by this app/i.test(m3uImport.text), 'Import backup does not say an .m3u did not come from this app, got ' + JSON.stringify(m3uImport.text));

  // 2. The same file on Check a backup says the same thing.
  const m3uCheck = await feed('libCheckFile', 'morning.m3u', M3U, 'libBackupMsg');
  assert.ok(/Import playlist/i.test(m3uCheck.text), 'Check a backup names the playlist chip for an .m3u, got ' + JSON.stringify(m3uCheck.text));
  assert.ok(!/Use a backup file made by this app/i.test(m3uCheck.text), 'Check a backup does not blame the file, got ' + JSON.stringify(m3uCheck.text));

  // 3. A JSON playlist keeps round 8246's answer.
  const plJson = await feed('libImportFile', 'morning.json', PLJSON, 'libBackupMsg');
  assert.ok(/Import playlist/i.test(plJson.text), 'a JSON playlist still names the playlist chip, got ' + JSON.stringify(plJson.text));

  // 4. A real backup is still a backup: no playlist sentence.
  const real = await feed('libImportFile', 'video-player-backup.json', BACKUP, 'libBackupMsg');
  assert.ok(!/Import playlist/i.test(real.text), 'a real backup is not sent to the playlist chip, got ' + JSON.stringify(real.text));

  console.log('PASS an .m3u this app exported is named as a playlist by both backup chips, while a JSON playlist and a real backup keep their own answers');
});
