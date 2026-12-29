// Run: node tests/round7661-import-says-when-the-bin-was-full.browser.cjs
// Round 7661: the recently removed list holds 20 entries. An import that overflowed it dropped the rest without a
// word - the drop was counted but only ever printed on the "nothing new to import" path - so a backup holding 25
// removed items landed 20 and the result line said nothing about the 5 that did not fit.
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const id = n => ('b' + String(n)).padEnd(11, 'x').slice(0, 11);
  const bin = [];
  for (let i = 0; i < 25; i++) bin.push({ list: 'favs', at: Date.now() - 1000, item: { id: id(i), title: 'removed ' + i } });
  const file = '/tmp/round7661-backup.json';
  fs.writeFileSync(file, JSON.stringify({ app: 'hd-video-player', version: 2, exportedAt: new Date().toISOString(),
    queue: [], favourites: [], later: [], playlists: [], moments: {}, notes: {}, lyrics: {}, lyricSync: {},
    practiceLoops: {}, history: [], stats: null, channels: [], chanSpeeds: {}, chanQuals: {}, chanVols: {}, chanCcs: {},
    ratings: {}, dlHistory: [], bin, settings: {} }));
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await boot();
  // the result line is replaced by a reload after settings land, so keep every version it shows
  await p.evaluate(() => {
    sessionStorage.removeItem('imp7661');
    const keep = t => { try { sessionStorage.setItem('imp7661', t); } catch (e) {} };
    const el = document.getElementById('libBackupMsg');
    if (el) new MutationObserver(() => keep(el.textContent)).observe(el, { childList: true, characterData: true, subtree: true });
    setInterval(() => { const e = document.getElementById('libBackupMsg'); if (e && e.textContent) keep(e.textContent); }, 100);
  });
  await p.setInputFiles('#libImportFile', file);
  await p.waitForTimeout(900);
  for (let i = 0; i < 20; i++) {
    let hit = false;
    try { hit = await p.evaluate(() => {
      const bg = document.getElementById('vpAskBg'); if (!bg) return false;
      const btns = Array.prototype.slice.call(bg.querySelectorAll('button'));
      const ok = btns.filter(b => (b.textContent || '').trim() === 'Import')[0] || btns[btns.length - 1];
      if (ok) { ok.click(); return true; } return false;
    }); } catch (e) { break; }  // the page reloads once settings land, so the dialog loop must not outlive it
    if (hit) break;
    await p.waitForTimeout(150);
  }
  await p.waitForTimeout(2500);
  const res = await p.evaluate(() => ({
    msg: sessionStorage.getItem('imp7661') || '',
    bin: (() => { try { return JSON.parse(localStorage.getItem('vp-bin.v1') || '[]').length; } catch (e) { return -1; } })()
  }));
  assert.equal(res.bin, 20, 'the recently removed list holds 20 of the 25 that came in; it held ' + res.bin);
  assert.match(res.msg, /recently removed list is full at 20: 5\./, 'the result line says the 5 that did not fit; it read ' + JSON.stringify(res.msg.slice(0, 400)));
  assert.deepEqual(errors, []);
  console.log('PASS an import that overflows the recently removed list says how many did not fit');
}).catch(e => { console.error(e); process.exitCode = 1; });
