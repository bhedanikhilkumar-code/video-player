// Round 16142 (w11): the archive result line names what took the row - the 200 cap, or a row it could not read.
//
// Measured on the base: a backup carrying four readable parked rows and one row whose id is not an 11-character id,
// imported onto a device with an empty shelf, said "The archive holds 200 videos at most, so one parked row was left
// out." The shelf held four rows afterwards; the cap took nothing. The row was dropped because it could not be read.
const assert = require('node:assert/strict');
const test = require('./round538-harness.cjs');

const row = (n) => ({ id: 'ARCH' + String(n).padStart(7, '0'), title: 'Parked ' + n, url: 'https://www.youtube.com/watch?v=arch' + n });
const valid = (n) => Array.from({ length: n }, (_, i) => row(i + 1));

test(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();

  const run = async (archive) => {
    const built = await p.evaluate((archive) => JSON.stringify({
      app: 'hd-video-player', version: 2, exportedAt: new Date().toISOString(),
      settings: { 'vp-archive388.v1': archive },
      library: { queue: [], favs: [], later: [], hist: [] },
    }), archive);
    // the import ends with "Reloading to apply", so the next case waits for the card to be back before it picks
    for (let i = 0; i < 60; i++) {
      const ready = await p.evaluate(() => !!document.getElementById('libImportFile'));
      if (ready) break;
      await p.waitForTimeout(500);
    }
    await p.evaluate(() => { localStorage.removeItem('vp-archive388.v1'); const el = document.getElementById('libBackupMsg'); if (el) el.textContent = ''; });
      await p.setInputFiles('#libImportFile', { name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(built) }, { timeout: 20000 });
    // the import ends with "Reloading to apply", so a poll can land mid-navigation: that is expected, not a failure
    for (let i = 0; i < 60; i++) {
      await p.waitForTimeout(300);
      let st = null;
      try {
        st = await p.evaluate(() => {
          const btn = [...document.querySelectorAll('#vpAskBg button')].find((x) => /^Import$/i.test((x.textContent || '').trim()));
          if (btn) { btn.click(); return { clicked: true, text: '' }; }
          const el = document.getElementById('libBackupMsg');
          return { clicked: false, text: el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : '' };
        });
      } catch (e) {
        continue;
      }
      if (st.clicked) continue;
      if (/Imported/i.test(st.text)) return st.text;
    }
    throw new Error('the import never reported a result');
  };

  const plain = await run(valid(5));
  assert.equal(/200 videos at most/.test(plain), false, 'five rows fit, so the cap is not named: ' + plain);
  assert.equal(/could not be read/.test(plain), false, 'and nothing was unreadable: ' + plain);

  const unread = await run(valid(4).concat([{ id: 'short', title: 'Broken row' }]));
  assert.notEqual(unread.indexOf('could not be read'), -1, 'the row that could not be read is named: ' + unread);
  assert.equal(/200 videos at most/.test(unread), false, 'and the cap is not blamed for it: ' + unread);
  assert.notEqual(unread.indexOf('Archive restored: 4'), -1, 'four rows did arrive: ' + unread);

});
