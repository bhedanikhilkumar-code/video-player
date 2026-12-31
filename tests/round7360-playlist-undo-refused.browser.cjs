// Undo after deleting a playlist silently did nothing when a playlist with that name existed again, so the
// Undo button promised a restore it did not make.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Course', items: [{ id: 'plitem00001', title: 'lesson' }] }]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'qitem000001', title: 'queued', dur: 600 }], favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const out = await p.evaluate(() => new Promise(async resolve => {
    window.vpConfirm = function () { return Promise.resolve(true); };
    const seen = [];
    const iv = setInterval(() => { const t = document.getElementById('vpToast'); if (t && t.textContent && seen.indexOf(t.textContent) < 0) seen.push(t.textContent); }, 100);
    const del = document.querySelector('#plList .pl-del');
    if (!del) { clearInterval(iv); return resolve({ toast: 'no delete button', n: -1 }); }
    del.click();
    await new Promise(r => setTimeout(r, 500));
    const m3u = '#EXTM3U\n#PLAYLIST:Course\n#EXTINF:120,lesson\nhttps://www.youtube.com/watch?v=abc12345678\n';
    const file = new File([m3u], 'list.m3u', { type: 'audio/x-mpegurl' });
    const inp = document.getElementById('plImportFile');
    Object.defineProperty(inp, 'files', { value: [file], configurable: true });
    inp.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise(r => setTimeout(r, 700));
    const undo = document.querySelector('#vpToast .vp-undo');
    if (!undo) { clearInterval(iv); return resolve({ toast: 'no undo button', n: -1 }); }
    undo.click();
    for (let i = 0; i < 30 && !seen.some(t => /Could not restore it/.test(t)); i++) await new Promise(r => setTimeout(r, 150));
    clearInterval(iv);
    let n = -1; try { n = JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]').length; } catch (e) {}
    resolve({ toast: seen.join(' | '), n });
  }));
  assert.equal(out.n, 1, 'the name clash keeps one playlist: ' + out.n + ' / ' + String(out.toast).slice(0, 120));
  assert.match(out.toast, /Could not restore it/, 'the refused undo says so: ' + String(out.toast).slice(0, 220));
  assert.deepEqual(errors, []);
  console.log('PASS an undo that cannot restore a playlist says why');
}).catch(e => { console.error(e); process.exitCode = 1; });
