// Round 13009 (w3-storage): the storage check reads one size.
//
// The panel under Playlists had its own size reader: kb(n) = Math.max(1, Math.round(n / 1024)) + " KB". Every store under
// half a kilobyte printed as "1 KB" and the total was rounded to a whole KB, so the panel's five rows added up to more
// than the total printed above them, and the card a screen up - which reads the same characters through
// window.__vpSize9485 - called those same stores 0.1 KB and 0.2 KB. Round 9485 unified the card's two formatters and left
// this caller behind; this guard is the arithmetic, not only the strings.
//
// Two parts, both on the live page: the panel's reader prints what the app's one formatter prints, and the rows the panel
// actually paints - the five it shows and the ones behind "Show N more kinds" - print each store's real size and never add
// up to more than the total they sit under.
const assert = require('node:assert/strict');
const fs = require('node:fs');

const file = process.argv[2] || null;
const src = file ? fs.readFileSync(file, 'utf8') : require('./page-source.cjs')();

function source(name) {
  const m = new RegExp('function\\s+' + name + '\\s*\\([^)]*\\)\\s*\\{').exec(src);
  assert.ok(m, name + ' is still in the page');
  let i = src.indexOf('{', m.index), depth = 0;
  for (; i < src.length; i++) { if (src[i] === '{') depth++; else if (src[i] === '}') { depth--; if (!depth) break; } }
  return src.slice(m.index, i + 1);
}

const VALUES = [0, 512, 1023, 1024, 1536, 10240, 102400, 1048576, 5242880];

const SEED = {
  'vp-prefs.v1': JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }),
  'vp-library.v1': JSON.stringify({ queue: [], favs: [], later: [], hist: [{ id: 'h1aaaaaaaaa', title: 'H1', t: 111, p: 30 }] }),
  'vp-lp.v1': JSON.stringify({ panel: true, pad: 'x'.repeat(2000) }),
  'vp-lp-pos.v1': JSON.stringify({ 'file:video.mp4|12345|1797750000000': { t: 210, a: 1700000000000 } }),
  'vp-lphist.v1': JSON.stringify({ 'video.mp4': { p: 2, t: 1700000000000, d: 600 } }),
  'vp-note-probe.v1': 'z'.repeat(300),
};

function kbOf(text) {
  const m = /^([\d.]+)\s*(B|KB|MB)$/.exec(String(text).trim());
  if (!m) return NaN;
  return m[2] === 'MB' ? Number(m[1]) * 1024 : m[2] === 'B' ? Number(m[1]) / 1024 : Number(m[1]);
}

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate((seed) => {
    localStorage.clear();
    Object.keys(seed).forEach((k) => localStorage.setItem(k, seed[k]));
  }, SEED);
  await boot();
  await p.waitForTimeout(900);
  await p.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => /^skip$/i.test((x.textContent || '').trim()));
    if (b) b.click();
  });
  await p.waitForTimeout(500);

  // 1. the panel: the arithmetic the person can do on the screen
  await p.evaluate(() => { const b = document.getElementById('storBtn'); if (b) b.click(); });
  await p.waitForTimeout(700);
  await p.evaluate(() => { const b = document.getElementById('storChkBtn'); if (b) b.click(); });
  await p.waitForTimeout(2200);

  const read = () => p.evaluate(() => {
    const pan = document.getElementById('storChkPanel');
    if (!pan) return null;
    const rows = [...pan.querySelectorAll('.bin-row')].map((r) => ({
      name: (r.children[0] || {}).textContent || '',
      size: (r.children[1] || {}).textContent || '',
    }));
    const totalLine = (pan.querySelector('p.hint') || {}).textContent || '';
    return { rows: rows, totalLine: totalLine };
  });

  const five = await read();
  assert.ok(five && five.rows.length, 'the storage check still paints its biggest items');
  assert.ok(/^Used by this app/.test(five.totalLine), 'the total line is still the total line (' + five.totalLine + ')');

  const more = await p.evaluate(() => {
    const b = [...document.querySelectorAll('#storChkPanel button')].find((x) => /\d+\s+more\s+kinds/i.test(x.textContent || ''));
    if (!b) return null;
    const label = b.textContent.trim();
    b.click();
    return label;
  });
  await p.waitForTimeout(600);
  const all = more ? await read() : five;

  const expected = await p.evaluate(() => {
    const out = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || k.indexOf('vp-') !== 0) continue;
      out.push(window.__vpSize9485(k.length + (localStorage.getItem(k) || '').length));
    }
    return out.sort();
  });

  const totalMatch = /:\s*([\d.]+\s*(?:B|KB|MB))\s*\(/.exec(all.totalLine);
  assert.ok(totalMatch, 'the total line still carries a size (' + all.totalLine + ')');
  const total = kbOf(totalMatch[1]);
  const sum = all.rows.reduce((a, r) => a + kbOf(r.size), 0);
  assert.ok(Number.isFinite(sum) && Number.isFinite(total), 'every row and the total carry a size (' + sum + ' vs ' + total + ')');
  assert.ok(sum <= total + 0.051,
    'the rows do not add up to more than the total they sit under (' + sum.toFixed(1) + ' KB of rows under ' + total.toFixed(1) + ' KB)');
  assert.ok(all.rows.length >= 6, 'the check still lists every store it measures (' + all.rows.length + ' rows)');

  assert.deepEqual(all.rows.map((r) => r.size).sort(), expected,
    'every row prints the size the app reads for that store, hidden ones included');

  // 2. the reader behind it: the panel's kb() prints exactly what the app's one formatter prints
  const shapes = await p.evaluate(({ kbSrc, vals }) => {
    const kb = new Function('return (' + kbSrc + ')')();
    const shared = typeof window.__vpSize9485 === 'function' ? window.__vpSize9485 : null;
    return { kb: vals.map((v) => kb(v)), shared: shared ? vals.map((v) => shared(v)) : null };
  }, { kbSrc: source('kb'), vals: VALUES });
  assert.ok(shapes.shared, 'the app still defines one size formatter and asks for it by name');
  assert.deepEqual(shapes.kb, shapes.shared, 'the storage check prints a size the way the card above it does');
  assert.notEqual(shapes.kb[1], '1 KB', '512 characters is not a whole kilobyte (' + shapes.kb[1] + ')');
  assert.equal(shapes.kb[0], '0.0 KB', 'nothing shows as nothing, not as the smallest unit (' + shapes.kb[0] + ')');

  console.log('PASS the storage check reads one size: ' + all.rows.length + ' rows (' + all.rows.map((r) => r.size).join(', ') +
    ') under a total of ' + totalMatch[1] + ', and the panel prints what the card above it prints');
}).catch((e) => { console.error(e); process.exitCode = 1; });
