// Round 9501 (w2): "Automatic backup: Off / Every week / Every month" never said what a period does.
//
// The only explanation lived in each chip's title attribute - "Downloads the backup file by itself when the last one
// is this old. Off by default." - which is a tooltip: a phone never shows it, and a person deciding between Off,
// Every week and Every month was choosing blind. A schedule whose result is invisible is the one setting on that card
// a person cannot check.
//
// The row now has a line under it saying what a period does and what it waits for, and this test holds that line to
// the app: it sets a weekly period with an old last-backup and three saved videos, reloads, and waits for the backup
// file the app downloads by itself.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  for (const lang of ['en', 'hi', 'gu']) {
    await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(400);
    const st = await p.evaluate(() => {
      const hint = document.getElementById('autoBkHint9501');
      const row = document.getElementById('autoBkRow296');
      return {
        text: hint ? hint.textContent.replace(/\s+/g, ' ').trim() : '',
        visible: !!(hint && hint.offsetParent !== null),
        afterRow: !!(hint && row && (row.compareDocumentPosition(hint) & Node.DOCUMENT_POSITION_FOLLOWING) > 0),
        chipTitle: (document.querySelector('#autoBkChips296 .chip') || {}).title || '',
      };
    });
    // The disagreement this round is about: the only explanation was a tooltip.
    assert.ok(st.text, lang + ': the automatic backup row says in visible text what a period does');
    assert.ok(st.visible && st.afterRow, lang + ': the line sits under the row and is on screen');
    assert.notEqual(st.text, st.chipTitle, lang + ': the line is not just the chip tooltip again (' + st.text + ')');
    const words = { en: [/downloads a new backup file/i, /three videos/i], hi: [/बैकअप फ़ाइल डाउनलोड/, /तीन वीडियो/], gu: [/બેકઅપ ફાઇલ ડાઉનલોડ/, /ત્રણ વીડિયો/] }[lang];
    for (const w of words) assert.ok(w.test(st.text), lang + ': the line says ' + w + ' (' + st.text + ')');
  }

  // The line is only true if a period really downloads a file by itself. Set a weekly period, an old last backup
  // and three saved videos, reload, and wait for the download.
  await p.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = 'en'; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s));
    localStorage.setItem('vp-autobk.v1', '7');
    localStorage.setItem('vp-backup-last.v1', String(Date.now() - 30 * 864e5));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(300);
  for (const id of ['dQw4w9WgXcQ', 'aaaaaaaaaaa', 'ccccccccccc']) {
    await p.evaluate((v) => { document.getElementById('linkInput').value = 'https://youtu.be/' + v; document.getElementById('queueBtn').click(); }, id);
    await p.waitForTimeout(250);
  }
  const saved = await p.evaluate(() => { const l = JSON.parse(localStorage.getItem('vp-library.v1') || 'null') || {}; return (l.queue || []).length; });
  assert.ok(saved >= 3, 'three videos are saved before the schedule is checked (' + saved + ')');
  // The app checks four seconds after load. The proof it ran is that the recorded last-backup moves on its own:
  // nobody pressed anything in this page.
  const old = await p.evaluate(() => Number(localStorage.getItem('vp-backup-last.v1')) || 0);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  const moved = await p.waitForFunction((was) => (Number(localStorage.getItem('vp-backup-last.v1')) || 0) > was, old, { timeout: 25000 }).then(() => true).catch(() => false);
  assert.ok(moved, 'a weekly period makes a backup by itself when the last one is old (recorded time did not move)');
  const said = await p.evaluate(() => { const e = document.getElementById('vpToast'); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; });
  assert.ok(/automatic/i.test(said), 'and the app says so when it happens (' + said + ')');
  assert.deepEqual(errors, []);
  console.log('PASS the automatic backup row explains itself, and a weekly period really downloads a backup by itself');
}).catch((e) => { console.error(e); process.exitCode = 1; });
