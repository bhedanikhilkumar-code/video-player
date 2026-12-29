// Favourites are not capped, but a favourites share link only carries the first 50 videos - and the sender was told
// "Anyone who opens it can add these 60 videos", a link that cannot exist. The count is the link's now, and the
// videos it leaves out are named.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    const favs = [];
    for (let i = 1; i <= 60; i++) favs.push({ id: 'sfv' + String(i).padStart(8, '0'), title: 'Fav ' + i });
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], hist: [], favs, later: [] }));
  });
  await boot();
  const out = await p.evaluate(async () => {
    const btn = document.getElementById('favShareBtn282');
    if (!btn) return { why: 'no favourites share chip' };
    let copied = '';
    window.vpCopySafe = function (t, cb) { copied = t; cb(true); };
    btn.click();
    await new Promise(r => setTimeout(r, 400));
    return { copied, toast: (document.getElementById('vpToast') || {}).textContent || '' };
  });
  assert.ok(!out.why, out.why);
  assert.ok(out.copied.indexOf('?fav=') > 0, 'a favourites link was built: ' + out.copied.slice(0, 60));
  const carried = JSON.parse(Buffer.from(out.copied.split('?fav=')[1], 'base64url').toString()).v.length;
  assert.equal(carried, 50, 'the link carries 50 videos');
  assert.match(out.toast, /50 videos/, 'the sender is told the count the link carries: ' + out.toast);
  assert.doesNotMatch(out.toast, /60 videos/, 'not the count of the whole list: ' + out.toast);
  assert.match(out.toast, /10 are left out/, 'and what the link leaves out: ' + out.toast);
  assert.deepEqual(errors, []);
  console.log('PASS A favourites share link names the videos it leaves out');
}).catch(e => { console.error(e); process.exitCode = 1; });
