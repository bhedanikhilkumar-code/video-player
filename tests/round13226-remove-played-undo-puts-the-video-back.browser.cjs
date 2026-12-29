// Round 13226 (w19): Remove played's removal can be taken back, and the video returns to the place it held.
//
// The chip removes a finished video from the queue and says so with an Undo that also names a key (Alt+Z). Nothing
// measured whether either route puts the video back where it was. The end is the player's own: the stub reports 100 of
// 100 and sends state 0, and the app's own advance is what removes the row. budget 90 s
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const A = 'rqundo000A1', B = 'rqundo000B1', C = 'rqundo000C1';
  const queue = () => p.evaluate(() => (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).map((v) => v.title));
  const toast = () => p.evaluate(() => { const t = document.getElementById('vpToast');
    if (!t || !t.classList.contains('show')) return { text: '', undo: false };
    const b = [].slice.call(t.querySelectorAll('button')).filter((x) => /undo/i.test(x.textContent || ''));
    return { text: (t.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80), undo: b.length > 0, label: b.length ? b[0].textContent.trim() : '' }; });
  await p.route('**youtube-nocookie.com/embed/**', (r) => {
    const id = (r.request().url().match(/embed\/([A-Za-z0-9_-]{11})/) || [])[1] || '';
    const end = id === A ? 'setTimeout(function(){parent.postMessage(JSON.stringify({event:"onStateChange",info:0}),"*");},1500);' : '';
    return r.fulfill({ status: 200, contentType: 'text/html',
      body: '<script>setInterval(function(){parent.postMessage(JSON.stringify({event:"onReady"}),"*");'
        + 'parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:100,duration:100,playerState:1}}),"*");},500);'
        + 'setTimeout(function(){parent.postMessage(JSON.stringify({event:"onStateChange",info:1}),"*");},400);' + end + '</' + 'script>' });
  });
  await p.evaluate((x) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, queueConsume: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [{ id: x.A, title: 'First' }, { id: x.B, title: 'Second' }, { id: x.C, title: 'Third' }], favs: [], later: [], hist: [], qcur: null,
    }));
  }, { A, B, C });
  await boot(); await p.waitForTimeout(700);
  const openFirst = () => p.evaluate(() => { const rows = [].slice.call(document.querySelectorAll('#queueList li'));
    const li = rows[0]; (li.querySelector('button.lib-open') || li.querySelector('button')).click(); });
  const playToEnd = async () => { await openFirst(); await p.waitForTimeout(9000); };

  // 1. the removal is announced with an Undo, and the row is gone
  await playToEnd();
  const removed = await queue();
  assert.deepEqual(removed, ['Second', 'Third'], 'the finished video has left the queue: ' + JSON.stringify(removed));
  const said = await toast();
  assert.ok(/Removed the finished video from the queue/.test(said.text), 'and the app says what it did: ' + JSON.stringify(said));
  assert.ok(said.undo, 'with an Undo offered: ' + JSON.stringify(said));
  assert.ok(/Alt\+Z/.test(said.label), 'and the key that does the same thing named on it: ' + JSON.stringify(said));

  // 2. clicking it puts the video back where it was
  await p.evaluate(() => { const t = document.getElementById('vpToast');
    [].slice.call(t.querySelectorAll('button')).filter((b) => /undo/i.test(b.textContent || ''))[0].click(); });
  await p.waitForTimeout(1200);
  const back = await queue();
  assert.deepEqual(back, ['First', 'Second', 'Third'], 'the video is back at the index it held: ' + JSON.stringify(back));

  // 3. the key named on the Undo does the same thing
  await playToEnd();
  const removed2 = await queue();
  assert.deepEqual(removed2, ['Second', 'Third'], 'the second finish removes it again: ' + JSON.stringify(removed2));
  await p.keyboard.press('Alt+z');
  await p.waitForTimeout(1200);
  const back2 = await queue();
  assert.deepEqual(back2, ['First', 'Second', 'Third'], 'and Alt+Z, the key the Undo names, puts it back at its index too: ' + JSON.stringify(back2));

  console.log('PASS Remove played can be taken back by the Undo and by the key it names, and the video returns to the place it held');
}).catch((e) => { console.error(e); process.exitCode = 1; });
