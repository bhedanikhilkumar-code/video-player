// A playlist import on a full storage wrote "Could not save" and then the success line overwrote it,
// so the app claimed an imported playlist that was never stored.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'existing', items: [] }]));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const out = await p.evaluate(() => new Promise(resolve => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-playlists.v1') throw new Error('quota'); return orig.call(this, k, v); };
    const m3u = '#EXTM3U\n#PLAYLIST:From a phone\n#EXTINF:120,First song\nhttps://www.youtube.com/watch?v=dQw4w9WgXcQ\n#EXTINF:90,Second song\nhttps://youtu.be/oHg5SJYRHA0\n';
    const file = new File([m3u], 'list.m3u', { type: 'audio/x-mpegurl' });
    const inp = document.getElementById('plImportFile');
    Object.defineProperty(inp, 'files', { value: [file], configurable: true });
    inp.dispatchEvent(new Event('change', { bubbles: true }));
    const seen = [];
    const iv = setInterval(() => { const m = document.getElementById('plMsg'); if (m && m.textContent) seen.push(m.textContent); }, 50);
    setTimeout(() => {
      clearInterval(iv);
      Storage.prototype.setItem = orig;
      resolve({ msg: seen.join(' | ') });
    }, 1200);
  }));
  assert.match(out.msg, /Could not save/, 'the failed save is reported: ' + out.msg.slice(0, 160));
  assert.ok(!/Imported playlist/.test(out.msg), 'no success claim after a failed save: ' + out.msg.slice(0, 160));
  assert.deepEqual(errors, []);
  console.log('PASS a playlist import that could not be saved does not claim success');
}).catch(e => { console.error(e); process.exitCode = 1; });
