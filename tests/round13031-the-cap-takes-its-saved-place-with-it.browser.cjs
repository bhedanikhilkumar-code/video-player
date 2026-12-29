// Round 13031 (w3-storage): the cap takes the saved place with it.
//
// When the 40-file history cap forgets a file, its saved place is supposed to go with it - the comment says so, and the
// hide row does it correctly. This path compares the position key's first bar-segment, which is "file:<name>", against the
// history's bare names, so it never matches and the place stays forever: a record nobody can reach, listed on the storage
// card as playback positions, and a Continue row for a file the app has just told the person it forgot.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const out = await p.evaluate(() => {
    const HK = 'vp-lphist.v1', PK = 'vp-lp-pos.v1';
    localStorage.removeItem(HK); localStorage.removeItem(PK);
    const hist = {};
    for (let i = 0; i < 40; i++) hist['old' + i + '.webm'] = { p: 1, t: 1000 + i, d: 600 };
    localStorage.setItem(HK, JSON.stringify(hist));
    const pos = { 'file:old0.webm|1000|100': { t: 120, a: 1700000000000 } };
    for (let i = 1; i < 40; i++) pos['file:old' + i + '.webm|1000|' + (100 + i)] = { t: 30, a: 1700000000000 };
    localStorage.setItem(PK, JSON.stringify(pos));
    if (typeof window.__vpLpHistNote505 !== 'function') return { noHook: true };
    window.__vpLpHistNote505('brand-new.webm', 600);
    const h = JSON.parse(localStorage.getItem(HK) || '{}');
    const q = JSON.parse(localStorage.getItem(PK) || '{}');
    const keys = Object.keys(q);
    const nameOf = (k) => String(k).split('|')[0].replace(/^file:/, '');
    return {
      noHook: false,
      forgotten: !Object.prototype.hasOwnProperty.call(h, 'old0.webm'),
      kept: Object.keys(h).length,
      orphan: keys.filter((k) => nameOf(k) === 'old0.webm'),
      totalPos: keys.length,
    };
  });
  assert.ok(!out.noHook, 'the history note hook is still on the page');
  assert.ok(out.forgotten, 'the cap forgot the oldest file (' + out.kept + ' rows left)');
  assert.equal(out.orphan.length, 0,
    'and took its saved place with it (still there: ' + JSON.stringify(out.orphan) + ', ' + out.totalPos + ' places in the store)');
  console.log('PASS the cap takes the saved place with it (' + out.kept + ' history rows, ' + out.totalPos + ' places, none for the file it forgot)');
}).catch((e) => { console.error(e); process.exitCode = 1; });
