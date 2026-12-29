// "Save matches as playlist" quietly kept the first 50 of a bigger search, so a search that matched 52 videos made a
// 50-video playlist and said nothing about the two it dropped.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const favs = [];
  for (let i = 0; i < 52; i++) favs.push({ id: 'mtc' + String(i).padStart(8, '0'), title: 'Lecture ' + i });
  await p.evaluate((list) => {
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], hist: [], later: [], favs: list }));
  }, favs);
  await boot();
  const out = await p.evaluate(async () => {
    window.vpAsk = function () { return Promise.resolve('Matches'); };
    const s = document.getElementById('libSearch');
    if (!s) return { why: 'no search box' };
    s.value = 'lecture';
    s.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise(r => setTimeout(r, 300));
    const btn = document.getElementById('libPlMatchBtn');
    if (!btn) return { why: 'no save-matches chip' };
    btn.click();
    await new Promise(r => setTimeout(r, 900));
    const pls = JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]');
    return { items: pls.length ? pls[0].items.length : 0, text: (document.getElementById('vpToast') || {}).textContent || '', line: (document.getElementById('plMsg') || {}).textContent || '' };
  });
  assert.ok(!out.why, out.why);
  assert.equal(out.items, 50, 'the playlist still caps at 50: ' + out.items);
  assert.ok(/2\b/.test(out.text) && /left out/.test(out.text), 'the toast names the two left out: ' + out.text);
  assert.ok(/2\b/.test(out.line) && /left out/.test(out.line), 'the panel line names the two left out: ' + out.line);
  assert.deepEqual(errors, []);
  console.log('PASS Save matches as playlist names the videos the 50 cap left out');
}).catch(e => { console.error(e); process.exitCode = 1; });
