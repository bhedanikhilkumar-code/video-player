// Round 13831 (w19): a restore says which rows it could not read, and keeps them for repair.
// Red on the tree before the fix: rpMsg read exactly "Lists restored." over four rows that vanished.
const R = '/home/sandbox/w19land/tests/';
const assert = require('assert');
const GOOD = { id: 'dQw4w9WgXcQ', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', title: 'Good row' };
const GOOD2 = { id: 'aBcDeFgHiJk', url: 'https://www.youtube.com/watch?v=aBcDeFgHiJk', title: 'Good row two' };
const BAD = [
  { id: 'abc', url: 'https://www.youtube.com/watch?v=abc', title: 'Short id row', why: 'id' },
  { id: 'abcdefghijklm', url: 'https://www.youtube.com/watch?v=abcdefghijklm', title: 'Long id row', why: 'id' },
  { url: 'https://www.youtube.com/watch?v=noid', title: 'No id row', why: 'no id' },
  { id: null, url: 'https://www.youtube.com/watch?v=nullid', title: 'Null id row', why: 'no id' }
];

async function restoreFrom(p, boot, rows) {
  await p.evaluate((rows) => {
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: [], later: [], pls: [] }));
    localStorage.removeItem('vp-library.refused.v1');
    localStorage.setItem('vp-restorepoints.v1', JSON.stringify([{ ts: Date.now() - 60000, kind: 'manual', d: { queue: rows, favs: [], later: [], playlists: [] } }]));
  }, rows);
  await boot();
  await p.waitForTimeout(1500);
  await p.evaluate(() => {
    const b = [...document.querySelectorAll('button')].filter(e => /^Restore$/i.test((e.textContent || '').trim()));
    if (b[0]) { b[0].scrollIntoView({ block: 'center' }); b[0].click(); }
  });
  await p.waitForTimeout(800);
  await p.evaluate(() => {
    const btns = [...document.querySelectorAll('#vpAskBg button, .vp-ask button, dialog button')];
    const ok = btns.filter(e => /^Restore$/i.test((e.textContent || '').trim()));
    if (ok.length) ok[ok.length - 1].click();
  });
  await p.waitForTimeout(1400);
  return p.evaluate(() => {
    const refused = JSON.parse(localStorage.getItem('vp-library.refused.v1') || 'null');
    const store = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    const el = (id) => { const e = document.getElementById(id); return e ? (e.textContent || '').replace(/\s+/g, ' ').trim() : null; };
    return { rpMsg: el('rpMsg'), refused: refused, queue: (store.queue || []).map(x => x && x.title) };
  });
}

require(R + 'round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 320, height: 844 });
  await boot();

  const bad = await restoreFrom(p, boot, [GOOD, GOOD2].concat(BAD));
  assert.strictEqual(bad.queue.length, 2, 'the two readable rows are restored: ' + JSON.stringify(bad.queue));
  assert.strictEqual(bad.rpMsg, 'Lists restored. Left out saved rows it could not read: 4.',
    'the line names the four rows it could not read, in the words the import path already uses: ' + JSON.stringify(bad.rpMsg));
  assert.ok(bad.refused && Array.isArray(bad.refused.rows), 'the rows it could not read are kept for repair');
  const got = bad.refused.rows.map(r => ({ list: r.list, why: r.why, title: r.row && r.row.title }));
  const want = BAD.map(r => ({ list: 'queue', why: r.why, title: r.title }));
  assert.deepStrictEqual(got, want, 'one record per row that went in, with the reason and the row as it arrived: ' + JSON.stringify(got));

  const clean = await restoreFrom(p, boot, [GOOD, GOOD2]);
  assert.strictEqual(clean.queue.length, 2, 'the clean point restores both rows');
  assert.strictEqual(clean.rpMsg, 'Lists restored.', 'a point with nothing unreadable says exactly "Lists restored." and nothing else: ' + JSON.stringify(clean.rpMsg));
  assert.ok(!clean.refused || !clean.refused.rows || clean.refused.rows.length === 0, 'a clean restore files nothing as refused');

  console.log('PASS the restore names the rows it could not read and leaves the clean one alone');
});
