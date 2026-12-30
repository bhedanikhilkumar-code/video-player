#!/usr/bin/env python3
# 14301 (w11): a playlist deleted after a rename is really deleted.
# savePlaylistsInner marks every name this tab wrote that the store did not already hold as a fresh write (round 14227), so a
# later save from another tab cannot read it as a removal. A RENAME looks the same to that rule: the new name is in the list
# and not in the store. So a delete within the fifteen seconds after a rename found its own name marked fresh, the merge kept
# the store's copy, and the card still said "Playlist deleted: <name>" with an Undo.
# The delete now clears its own mark first: after an explicit delete the absence is this tab's own removal, not a stale store.
import glob, hashlib, os, subprocess, sys

NUM = os.path.basename(__file__).split('-')[1]
GUARD = 'tests/round' + NUM + '-delete-after-rename.browser.cjs'

FRESH = ('  var plWrote7473 = {};\n'
         '  function plWroteFresh7473(name) {\n'
         '    var at = plWrote7473[name];\n'
         '    return typeof at === "number" && Date.now() - at < 15000;\n'
         '  }')
HELPER = (FRESH + '\n'
          '  /* Round ' + NUM + ' (w11): a delete this tab just made is a removal, not a stale store copy. The fresh-write mark\n'
          '     above exists so another tab\'s save cannot read this tab\'s new playlist as gone; a rename sets the same mark on the\n'
          '     new name, and the delete that follows was then read as "the store still has it" and put back. */\n'
          '  function plForget7473(name) { try { delete plWrote7473[name]; } catch (e) {} }')

DELETE_OLD = ('        var gone = playlists.splice(idx, 1)[0];\n'
              '        var okQ67469 = savePlaylists(); renderPlaylists();')
DELETE_NEW = ('        var gone = playlists.splice(idx, 1)[0];\n'
              '        plForget7473(gone.name);\n'
              '        var okQ67469 = savePlaylists(); renderPlaylists();')

GUARD_SRC = '''// Round %s (w11): a playlist deleted after a rename is gone from the store, not just from the card.
//
// Rename "Alpha" to "Gamma", then delete it: the card said "Playlist deleted: Gamma" and offered Undo, the row went away, and
// the playlist was back in the store a moment later - and after a reload. The rename marks the new name as this tab's own
// fresh write (round 14227), and the merge that protects that mark read the delete as a store copy this tab had not caught up
// with, so it put the playlist back.
//
// This runs the whole flow in a fresh profile and reads the store, so it fails on the sentence and on the bytes.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const seed = () => p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'qqqqqqqqqq3', title: 'Q' }], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([
      { name: 'Alpha', items: [{ id: 'aaaaaaaaaa1', title: 'A' }] },
      { name: 'Beta', items: [{ id: 'bbbbbbbbbb2', title: 'B' }] }
    ]));
  });
  const store = () => p.evaluate(() => JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]').map((x) => x.name));
  const toast = () => p.evaluate(() => {
    const t = document.querySelector('#vpToast');
    return t ? (t.innerText || '').replace(/\\s+/g, ' ').trim() : '';
  });
  const menu = async () => {
    const m = await p.$('#plList .pl-item .pl-more-btn');
    assert.ok(m, 'the first playlist row carries a More actions chip');
    await m.focus();
    await p.keyboard.press('Enter');
    await p.waitForTimeout(350);
  };
  const pick = async (prefix) => {
    const el = await p.$(`[role="menu"] button[aria-label^="${prefix}"]`);
    assert.ok(el, 'the menu carries ' + prefix);
    await el.focus();
    await p.keyboard.press('Enter');
    await p.waitForTimeout(350);
  };
  const answer = async (value) => {
    const ok = await p.evaluate((v) => {
      const d = document.querySelector('dialog[open], [role="dialog"]:not([hidden]), .vp-confirm:not([hidden])');
      if (!d) return false;
      const inp = d.querySelector('input');
      if (inp) { inp.value = v; inp.dispatchEvent(new Event('input', { bubbles: true })); }
      const b = [...d.querySelectorAll('button')].find((x) => /^(Save|OK|Ok|Done|Delete)/i.test((x.getAttribute('aria-label') || x.textContent || '').trim()));
      if (!b) return false;
      b.focus();
      return true;
    }, value);
    assert.ok(ok, 'the dialog asks for ' + (value || 'confirmation'));
    await p.keyboard.press('Enter');
    await p.waitForTimeout(700);
  };

  await seed();
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(500);
  assert.deepEqual(await store(), ['Alpha', 'Beta'], 'the profile starts with the two playlists');

  await menu();
  await pick('Rename');
  await answer('Gamma');
  assert.deepEqual(await store(), ['Gamma', 'Beta'], 'the rename landed');

  await menu();
  await pick('Delete');
  await answer('');
  await p.waitForTimeout(1500);

  const said = await toast();
  assert.match(said, /Playlist deleted: Gamma/, 'the card says the playlist was deleted: ' + said);
  assert.deepEqual(await store(), ['Beta'], 'and the store really lost it, not just the card');

  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(600);
  assert.deepEqual(await store(), ['Beta'], 'and it is still gone after a reload');

  console.log('PASS a playlist deleted after a rename is gone from the store, and stays gone');
});
''' % NUM


def main():
    open(GUARD, 'w', encoding='utf8').write(GUARD_SRC)
    print('apply: wrote ' + GUARD)

    html = open('index.html', encoding='utf8').read()
    bundles = [c for c in sorted(glob.glob('app-*.js')) if c in html]
    hit = [n for n in bundles if open(n, encoding='utf8').read().count(FRESH) == 1 and open(n, encoding='utf8').read().count(DELETE_OLD) == 1]
    print('apply: the fresh-write mark and the delete are in ' + str(hit))
    if len(hit) != 1:
        print('apply: REFUSED - expected both anchors in exactly one bundle')
        return 3
    b = open(hit[0], encoding='utf8').read()
    b = b.replace(FRESH, HELPER).replace(DELETE_OLD, DELETE_NEW)
    open(hit[0], 'w', encoding='utf8').write(b)

    path = hit[0]
    data = open(path, 'rb').read()
    num = path.split('.')[0].split('-')[1]
    newname = 'app-' + num + '.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
    if newname != path:
        os.rename(path, newname)
        html = open('index.html', encoding='utf8').read()
        if path not in html:
            print('apply: index.html does not name ' + path)
            return 5
        open('index.html', 'w', encoding='utf8').write(html.replace(path, newname))
        print('apply: relinked ' + path + ' -> ' + newname)
    for cmd in (['sh', 'scripts/check-bundles.sh', '--write'], ['sh', 'scripts/check-bundles.sh']):
        p = subprocess.run(cmd, capture_output=True, text=True)
        if p.returncode != 0:
            print('apply: ' + ' '.join(cmd) + ' failed: ' + (p.stdout + p.stderr).strip())
            return 6
    print('apply: a delete clears its own fresh-write mark before it saves')
    return 0


if __name__ == '__main__':
    sys.exit(main())
