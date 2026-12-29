// Round 9136: the unhappy path tells the person what happened, measured rather than read.
//
// Worker 7's area, measured on its surface rather than from its notes. Two failures a person can hit: a backup that
// only half reads, and a save the browser refuses. Both are compared against what the app actually holds afterwards,
// and the refused-save sentence is compared against the app's own success sentence captured first - so nothing here
// holds a copy of the app's words, only the relationship between what happened and what was said.
//
// Order matters: the import runs first, because the refused-save half installs a storage stub that stays installed for
// the rest of the page's life (a second addInitScript cannot take it away).
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();

  // 1. A backup with four readable rows and four that no reader can show.
  const store = () => p.evaluate(() => {
    const raw = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    return {
      favs: (raw.favs || []).length, hist: (raw.hist || []).length, queue: (raw.queue || []).length,
      msg: ((document.getElementById('libBackupMsg') || {}).textContent || '').trim()
    };
  });
  const empty = await store();
  assert.deepEqual({ favs: empty.favs, hist: empty.hist, queue: empty.queue }, { favs: 0, hist: 0, queue: 0 }, 'the library starts empty (' + JSON.stringify(empty) + ')');
  const backup = {
    app: 'video-player', version: 1, exported: new Date().toISOString(),
    queue: [{ id: 'abcdefghijk', title: 'A readable video', ts: Date.now() }, { id: '', title: '', broken: true }],
    favourites: [{ id: 'abcdefghijk', title: 'A readable video' }, { nope: 1 }],
    playlists: [{ name: 'List one', items: [{ id: 'abcdefghijk', title: 'A readable video' }, null] }],
    history: [{ id: 'abcdefghijk', title: 'A readable video', ts: Date.now() }, { junk: true }]
  };
  // The confirm is a promise, not a boolean: a stub returning true throws inside the page ("vpConfirm(...).then is
  // not a function") and the import does nothing at all.
  await p.evaluate(() => { window.vpConfirm = function () { return Promise.resolve(true); }; });
  await p.locator('#libImportFile').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
  await p.waitForTimeout(1500);
  const imported = await store();
  assert.deepEqual({ favs: imported.favs, hist: imported.hist, queue: imported.queue }, { favs: 1, hist: 1, queue: 1 },
    'the four readable rows landed and the four broken ones did not (' + JSON.stringify(imported) + ')');
  assert.ok(/4/.test(imported.msg), 'and the line names the four rows it could not read (' + JSON.stringify(imported.msg) + ')');
  assert.ok(/1/.test(imported.msg), 'beside what did land (' + JSON.stringify(imported.msg) + ')');

  // 2. A save the browser refuses: the control still moves on screen, the store keeps what it had, and the sentence is
  //    not the success sentence.
  const theme = () => p.evaluate(() => {
    const b = document.getElementById('themeBtn') || document.getElementById('actThemeBtn');
    let stored = null;
    try { const s = localStorage.getItem('vp-prefs.v1'); stored = s ? (JSON.parse(s).theme || null) : null; } catch (e) { stored = 'throws'; }
    return { label: b ? (b.getAttribute('aria-label') || '').trim() : null, stored: stored, toast: ((document.getElementById('vpToast') || {}).textContent || '').trim() };
  });
  const clickTheme = () => p.evaluate(() => { const b = document.getElementById('themeBtn') || document.getElementById('actThemeBtn'); if (b) b.click(); });
  await clickTheme();
  await p.waitForTimeout(600);
  const worked = await theme();
  assert.ok(worked.toast, 'a save that works says something (' + JSON.stringify(worked) + ')');

  await p.addInitScript(() => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (String(k).indexOf('vp-') === 0) throw new DOMException('quota', 'QuotaExceededError');
      return orig.call(this, k, v);
    };
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(600);
  const before = await theme();
  await clickTheme();
  await p.waitForTimeout(900);
  const refused = await theme();
  assert.notEqual(refused.label, before.label, 'the control still does what it says on screen (' + JSON.stringify({ before, refused }) + ')');
  assert.equal(refused.stored, before.stored, 'while the store keeps the value it had (' + JSON.stringify({ before, refused }) + ')');
  assert.notEqual(refused.toast, worked.toast, 'and the sentence is not the success sentence (' + JSON.stringify({ worked: worked.toast, refused: refused.toast }) + ')');
  assert.ok(refused.toast.length > 0, 'it says what happened instead (' + JSON.stringify(refused.toast) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the unhappy path tells the truth: ' + JSON.stringify({ imported: imported.msg.slice(0, 120), refused: refused.toast.slice(0, 90) }));
}).catch((e) => { console.error(e); process.exitCode = 1; });
