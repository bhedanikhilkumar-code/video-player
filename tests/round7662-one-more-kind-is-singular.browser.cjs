// Run: node tests/round7662-one-more-kind-is-singular.browser.cjs
// Round 7662: when exactly one kind of saved data is left over, the import line read "1 more kinds of saved data
// restored." - the plural sentence with a 1 in front of it.
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const id = n => ('c' + String(n)).padEnd(11, 'x').slice(0, 11);
  const bin = [];
  for (let i = 0; i < 3; i++) bin.push({ list: 'favs', at: Date.now() - 1000, item: { id: id(i), title: 'removed ' + i } });
  const file = '/tmp/round7662-backup.json';
  fs.writeFileSync(file, JSON.stringify({ app: 'hd-video-player', version: 2, exportedAt: new Date().toISOString(),
    queue: [], favourites: [], later: [], playlists: [], moments: {}, notes: {}, lyrics: {}, lyricSync: {},
    practiceLoops: {}, history: [], stats: null, channels: [], chanSpeeds: {}, chanQuals: {}, chanVols: {}, chanCcs: {},
    ratings: {}, dlHistory: [], bin, settings: {} }));
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await boot();
  await p.evaluate(() => {
    sessionStorage.removeItem('imp7662');
    const keep = t => { try { sessionStorage.setItem('imp7662', t); } catch (e) {} };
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
    }); } catch (e) { break; }  // the page reloads once settings land
    if (hit) break;
    await p.waitForTimeout(150);
  }
  await p.waitForTimeout(2500);
  const msg = await p.evaluate(() => sessionStorage.getItem('imp7662') || '');
  assert.match(msg, /One more kind of saved data restored\./, 'one leftover kind reads as one kind; it said ' + JSON.stringify(msg.slice(0, 300)));
  assert.ok(!/1 more kinds/.test(msg), 'and never "1 more kinds"; it said ' + JSON.stringify(msg.slice(0, 300)));
  for (const [lang, re_] of [['hi', /[\u0900-\u097F]/], ['gu', /[\u0A80-\u0AFF]/]]) {
    await p.click('#langBtn');
    await p.waitForFunction(() => document.getElementById('langBtn').getAttribute('aria-busy') === 'false', null, { timeout: 60000 });
    assert.equal(await p.evaluate(() => document.documentElement.lang), lang);
    const t = await p.evaluate(() => ({ one: window.T('One more kind of saved data restored.'), many: window.T('{n} more kinds of saved data restored.') }));
    assert.match(t.one, re_, 'the singular sentence a ' + lang + ' reader sees: ' + JSON.stringify(t.one));
    assert.notEqual(t.one, 'One more kind of saved data restored.', 'the singular sentence is translated in ' + lang);
    assert.match(t.many, re_, 'the plural sentence a ' + lang + ' reader sees: ' + JSON.stringify(t.many));
    assert.ok(/\{n\}/.test(t.many), 'the plural sentence still takes the count in ' + lang + ': ' + JSON.stringify(t.many));
  }
  assert.deepEqual(errors, []);
  console.log('PASS one leftover kind of saved data reads as one kind, in all three languages');
}).catch(e => { console.error(e); process.exitCode = 1; });
