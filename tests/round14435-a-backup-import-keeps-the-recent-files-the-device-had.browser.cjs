// Round 14435 (w3-storage): a backup import keeps the recent files the device already had, and the preview counts them.
//
// Measured on the base before the fix: the device held three recent files, the file carried two others, and after the
// import the store held only the file's two - the device's three were gone, no dialog was shown at all, and nothing on
// the screen said so. The import writes the store through its raw-key path, which wrote it from the file and nothing
// else, and the preview that asks first counted none of it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const row = (n, t) => ({ t: t, n: n + '.mp4', s: 100, m: 1 });
  const keysOf = () => p.evaluate(() => {
    try {
      const v = JSON.parse(localStorage.getItem('vp-lphist.v1') || '{}');
      return (v && typeof v === 'object' && !Array.isArray(v)) ? Object.keys(v).sort() : [];
    } catch (e) { return ['unreadable']; }
  });
  const clean = () => p.evaluate(() => {
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
  });
  const deviceRows = {
    'file:dev-a.mp4|100|1': row('dev-a', 1700000000),
    'file:dev-b.mp4|100|1': row('dev-b', 1700000001),
    'file:dev-c.mp4|100|1': row('dev-c', 1700000002),
  };
  const seed = () => p.evaluate((dm) => { localStorage.setItem('vp-lphist.v1', JSON.stringify(dm)); }, deviceRows);

  await clean();
  await seed();
  await boot();
  const before = await keysOf();
  assert.deepEqual(before, ['file:dev-a.mp4|100|1', 'file:dev-b.mp4|100|1', 'file:dev-c.mp4|100|1'],
    'the device starts with its own three recent files: ' + JSON.stringify(before));

  // one real export, taken once, before the case sets up the file it imports
  await p.evaluate(() => {
    window.__cap = null;
    URL.createObjectURL = function (b) { try { b.text().then(function (t) { window.__cap = t; }); } catch (e) {} return 'blob:captured'; };
    HTMLAnchorElement.prototype.click = function () {};
  });
  await p.evaluate(() => document.getElementById('libExport').click());
  await p.waitForFunction(() => window.__cap !== null, null, { timeout: 20000 });
  const base = JSON.parse(await p.evaluate(() => window.__cap));

  const fileWith = (hist) => {
    const f = JSON.parse(JSON.stringify(base));
    f.queue = []; f.queuePos = null; f.favourites = []; f.later = []; f.playlists = []; f.history = [];
    f.moments = {}; f.notes = {}; f.lyrics = {}; f.lyricSync = {}; f.practiceLoops = {}; f.channels = [];
    f.ratings = {}; f.dlHistory = []; f.bin = []; f.stats = null;
    f.settings = { 'vp-lphist.v1': hist };
    return JSON.stringify(f);
  };

  const text = fileWith({
    'file:backup-x.mp4|100|1': row('backup-x', 1700000010),
    'file:backup-y.mp4|100|1': row('backup-y', 1700000011),
  });
  await p.setInputFiles('#libImportFile', { name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(text, 'utf8') });
  await p.waitForTimeout(2500);
  const card = await p.evaluate(() => {
    const c = document.querySelector('#vpAskBg .vp-ask-card');
    return { open: !!(c && c.offsetParent !== null), text: c ? (c.innerText || c.textContent || '').replace(/\s+/g, ' ').trim() : '' };
  });
  assert.ok(card.open, 'a file carrying recent files asks before it changes anything - no dialog was shown');
  assert.ok(/Recent files \+2/.test(card.text), 'the preview counts the two recent files this device does not hold: ' + card.text.slice(0, 300));

  const pressed = await p.evaluate(() => {
    const c = document.querySelector('#vpAskBg .vp-ask-card');
    if (!c) return false;
    const b = [...c.querySelectorAll('button')].find((x) => /Import|Restore|Yes|OK/i.test((x.textContent || '').trim()));
    if (!b) return false;
    b.click();
    return true;
  });
  assert.ok(pressed, 'the dialog offered the way to go ahead');
  await p.waitForTimeout(3000);

  const after = await keysOf();
  for (const k of ['file:dev-a.mp4|100|1', 'file:dev-b.mp4|100|1', 'file:dev-c.mp4|100|1']) {
    assert.ok(after.indexOf(k) >= 0, 'the device keeps its own recent file ' + k + ': ' + JSON.stringify(after));
  }
  for (const k of ['file:backup-x.mp4|100|1', 'file:backup-y.mp4|100|1']) {
    assert.ok(after.indexOf(k) >= 0, 'the file\'s recent file ' + k + ' was added: ' + JSON.stringify(after));
  }
  // Round 15437 (w3-storage): this read the whole page for one line the import writes into its own status element
  // (#libBackupMsg, role="status"). A whole-page read is a read of everything on screen - every other card's text, and
  // the script source the page carries - so the line it matched need not have been the import's. It reads the element
  // the app writes the line to, and the claim is the same one.
  // Round 15486 (w3-storage): the result element goes empty for a moment after an import - "...Reloading to apply..."
  // first, then nothing for up to 2.5 s, then the line with the file name on it. A fixed sample lands in that gap on a
  // loaded box and the guard reads '' over an import that worked (measured in a landing at 09:05: actual '',
  // expected "Local file history restored: 2."). It waits for the line itself now, and refuses the reloading note.
  await p.waitForFunction(() => {
    const el = document.getElementById('libBackupMsg');
    const t = (el && (el.innerText || el.textContent)) || '';
    return /Local file history restored: \d+\./.test(t) && !/Reloading to apply/.test(t);
  }, null, { timeout: 20000 }).catch(() => null);
  const said = await p.evaluate(() => {
    const el = document.getElementById('libBackupMsg');
    const t = (el && (el.innerText || el.textContent)) || '';
    const m = t.match(/Local file history restored: \d+\./);
    return m ? m[0] : '';
  });
  assert.equal(said, 'Local file history restored: 2.', 'the result line counts the two rows the merge added');
  console.log('PASS a backup import keeps the recent files the device had, and the preview counts them');
}).catch((e) => { console.error('FAIL', e && e.message); process.exitCode = 1; });
