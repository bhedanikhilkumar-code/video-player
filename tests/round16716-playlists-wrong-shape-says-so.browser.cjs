// Round 16716 (w29): a playlists store that parses but is not a list says so instead of vanishing.
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));
const fail = (m) => { console.error('FAIL ' + m); process.exitCode = 1; };
const row = (id) => ({ id, title: id, ts: Date.now(), t: 0, dur: 600, done: false });
(async () => {
  await harness(async ({ p, boot }) => {
    await boot();
    const seed = async (raw) => {
      await p.evaluate((v) => {
        localStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [], qcur: 0 }));
        if (v === null) localStorage.removeItem('vp-playlists.v1'); else localStorage.setItem('vp-playlists.v1', v);
      }, raw);
      await p.reload({ waitUntil: 'domcontentloaded' });
      await p.waitForTimeout(1700);
    };
    const state = () => p.evaluate(() => {
      const txt = (document.body.innerText || '').replace(/\s+/g, ' ');
      return {
        said: /Could not read your saved playlists/i.test(txt),
        line: (() => { const i = txt.indexOf('Could not read'); return i >= 0 ? txt.slice(i, i + 150) : ''; })(),
        copy: !!localStorage.getItem('vp-corrupt-vp-playlists.v1'),
        stored: localStorage.getItem('vp-playlists.v1') || '',
        cards: document.querySelectorAll('#plList li.pl-item').length
      };
    });
    for (const [label, raw] of [['object', '{"nope":1}'], ['string', '"just a string"']]) {
      await seed(raw);
      const s = await state();
      if (!s.said) fail('a playlists store holding ' + label + ' (' + raw + ') was dropped without a word: ' + JSON.stringify(s));
      else if (!s.copy) fail('the ' + label + ' store was reset but no copy was kept: ' + JSON.stringify(s));
    }
    await seed(JSON.stringify([{ name: 'Study', items: [row('plvid000001')] }]));
    const good = await state();
    if (good.said) fail('a good playlists store was called damage: ' + JSON.stringify(good));
    if (good.cards !== 1) fail('a good playlists store drew ' + good.cards + ' cards instead of 1');
    console.log('ok ' + JSON.stringify({ good }));
  });
})().catch(e => { console.error('ERR ' + (e && e.stack || e)); process.exit(1); });
