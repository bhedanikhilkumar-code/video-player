// Round 9178: a hidden command is named under the results, not only when nothing matches.
//
// In Simple mode the palette leaves out the rows whose control is hidden, and the empty state says which
// command is hidden when a query matches nothing. But a query that names a hidden command can still match
// some other row on a stray keyword - "downloader" matched "Heading tiles", whose word list carries it -
// and then the screen showed an unrelated row and said nothing about the command the person typed.
//
// The note now sits under the results: the weak match keeps its place, and one line names the hidden
// command and how to get it. It fires when the query names the hidden command - "download" is inside
// "Downloader" - and stays quiet for a word that only appears in some other command's word list, because
// a note about a command nobody named is noise on a screen that already has rows.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate(() => document.getElementById('simpleModeChk').click());
  await p.waitForTimeout(1000);

  const search = async (query) => {
    await p.keyboard.down('Control');
    await p.keyboard.press('KeyK');
    await p.keyboard.up('Control');
    await p.waitForSelector('#vpPalIn', { timeout: 4000 });
    await p.fill('#vpPalIn', query);
    await p.waitForTimeout(350);
    const out = await p.evaluate(() => {
      const list = document.getElementById('vpPalList');
      const rows = Array.from(list.querySelectorAll('.vp-pal-item')).map((d) => (d.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40));
      const note = list.querySelector('.vp-pal-note8405');
      const live = (document.getElementById('vpPalLive') || {}).textContent || '';
      return { rows, note: note ? (note.textContent || '').trim() : null, live: live.trim() };
    });
    await p.keyboard.press('Escape');
    await p.waitForTimeout(150);
    return out;
  };

  // A query that names the hidden Downloader: the rows it matched stay, and the note names the command.
  const named = await search('downloader');
  assert.ok(named.rows.length > 0, 'the weak match is still shown (' + JSON.stringify(named.rows) + ')');
  assert.ok(named.note && /Simple mode hides/.test(named.note), 'and the note names the hidden command: ' + JSON.stringify(named.note));
  assert.ok(/Downloader/.test(named.note), 'the note names Downloader: ' + JSON.stringify(named.note));
  assert.ok(/Downloader/.test(named.live), 'and the live region says it too: ' + JSON.stringify(named.live));

  // The note asks only whether the query names a hidden command, not whether it appears somewhere in
  // that command's word list: Simple mode hides a lot of rows, and a note about a command nobody named
  // would be noise on a screen that already has rows. That is one flag in the source, so it is checked
  // here rather than hunted for with a query that happens to miss.
  const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'index.html'), 'utf8');
  assert.ok(/var note8405 = hiddenHit8405\(q, true\)/.test(src), 'the note matches the hidden command by name only');

  assert.deepEqual(errors, []);
  console.log('PASS a hidden command is named under the results, and only when the query names it');
}).catch((e) => { console.error(e); process.exitCode = 1; });
