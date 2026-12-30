// The archived shelf holds 200 videos. Archiving one more from Watch later silently dropped the
// oldest entry off the shelf - the video was gone with the toast still saying "Archived." and the
// Undo only bringing the new one back. Round 7333 refuses the archive when the shelf is full, the
// way Watch later already refuses at 50.
const assert = require('node:assert/strict');
const arch = () => { const a = []; for (let i = 1; i <= 200; i++) a.push({ id: 'ar' + String(i).padStart(9, '0'), title: 'archived ' + i, ts: 0, archTs: Date.now() - i * 1000 }); return a; };
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(a => {
    localStorage.setItem('vp-archive388.v1', JSON.stringify(a));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [{ id: 'zz000000001', title: 'keep me', ts: Date.now() }], hist: [] }));
  }, arch());
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const before = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-archive388.v1') || '[]').length);
  assert.equal(before, 200, 'the shelf starts full at two hundred: ' + before);
  const clicked = await p.evaluate(() => {
    const b = document.querySelector('[aria-label^="Archive - hide from Watch later, keep it saved"]');
    if (!b) return 'no archive button on the Watch later row';
    b.click();
    return 'clicked';
  });
  assert.equal(clicked, 'clicked');
  const toast = await p.evaluate(() => new Promise(resolve => {
    const seen = [];
    const iv = setInterval(() => { const t = document.getElementById('vpToast'); if (t && t.textContent) seen.push(t.textContent); }, 60);
    setTimeout(() => { clearInterval(iv); resolve(seen.join(' | ')); }, 900);
  }));
  const state = await p.evaluate(() => ({
    arch: JSON.parse(localStorage.getItem('vp-archive388.v1') || '[]'),
    later: JSON.parse(localStorage.getItem('vp-library.v1') || '{}').later || []
  }));
  assert.equal(state.arch.length, 200, 'the shelf stays at two hundred: ' + state.arch.length);
  assert.ok(state.arch.some(x => x.id === 'ar000000200'), 'the oldest entry is still on the shelf');
  assert.ok(state.later.some(x => x.id === 'zz000000001'), 'the video stays in Watch later');
  assert.match(toast, /archive is full at 200/, 'the toast says the shelf is full: ' + toast.slice(0, 200));
  assert.deepEqual(errors, []);
  console.log('PASS a full archive refuses the new entry instead of dropping the oldest one');
}).catch(e => { console.error(e); process.exitCode = 1; });
