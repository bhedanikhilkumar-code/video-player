// Round 9468: the queue card writes two files - a text file and an .m3u - and the picker beside them ("Add links from
// a text file") accepted only text/plain,.txt,.text,.md,.csv, so the .m3u this card had just written could not be
// chosen to add those links back. The playlist import has taken .m3u since it was written; the queue import had not.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const accept = await p.evaluate(() => document.getElementById('queueTxtFile').accept);
  assert.match(accept, /\.m3u8?/, 'the picker takes the .m3u this card writes: ' + accept);
  assert.match(accept, /text\/plain|\.txt/, 'and still takes a plain text file: ' + accept);

  const m3u = '#EXTM3U\n#EXTINF:-1,Clip A, with "quotes"\nhttps://youtu.be/dQw4w9WgXcQ\n#EXTINF:-1,Second one\nhttps://youtu.be/9bZkp7q19f0\n';
  await p.evaluate(text => {
    const dt = new DataTransfer();
    dt.items.add(new File([text], 'video-player-queue.m3u', { type: 'audio/x-mpegurl' }));
    const inp = document.getElementById('queueTxtFile');
    inp.files = dt.files;
    inp.dispatchEvent(new Event('change', { bubbles: true }));
  }, m3u);
  await p.waitForTimeout(2500);
  const state = await p.evaluate(() => { try { const l = JSON.parse(localStorage.getItem('vp-library.v1') || '{}'); return { n: (l.queue || []).length, ids: (l.queue || []).map(x => x.id) }; } catch (e) { return null; } });
  assert.equal(state.n, 2, 'both rows of the .m3u landed: ' + JSON.stringify(state));
  assert.deepEqual(state.ids, ['dQw4w9WgXcQ', '9bZkp7q19f0'], 'in the order the file lists them');
  assert.deepEqual(errors, []);
  console.log('PASS the queue picker takes the .m3u this card writes, and its rows land in order');
}).catch(error => { console.error(error); process.exitCode = 1; });
