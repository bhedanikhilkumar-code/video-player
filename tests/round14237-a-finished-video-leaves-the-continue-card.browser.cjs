// Round w27 (lane w27, resume): the card follows the video that just finished.
//
// Measured on the base (65e7e8f) with the library open and two history rows - "Watched to end" at 0:10 / 5:00 and
// "Stopped halfway" at 2:30 / 5:00. The first one was opened and played to its end (the player's own messages: time 300,
// playerState 0, then onStateChange 0). The app wrote its own truth into the store - the row became {t: 0, done: true} -
// and the card went on showing the state before it:
//
//   #histFinLine        "0 / 2 finished"                       (the store says one is finished)
//   Continue watching   "Watched to end 0:10 / 5:00 . 4 min left"   (a finished video, offered to resume)
//
// Neither a scope chip (History, then All), nor re-opening the library section, nor three more seconds changed it. A reload
// showed the truth: "1 / 2 finished", the row gone from Continue watching, and "✓ Watched" on the history row.
//
// The guard drives the same end-of-video messages the app's own player sends, and reads only the two sentences a person
// reads. Shown able to fail: without the repaint the two assertions below report "0 / 2 finished" and the finished row
// still in Continue watching.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const now = Date.now();
  const hist = [
    { id: 'aaaaaaaaaaa', title: 'Watched to end', dur: 300, ts: now - 60e3, t: 10 },
    { id: 'bbbbbbbbbbb', title: 'Stopped halfway', dur: 300, ts: now - 120e3, t: 150 }
  ];
  await p.evaluate((hist) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist }));
  }, hist);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(1200);
  await p.evaluate(() => { try { window.vpExpandSection('library'); } catch (e) {} });
  await p.waitForTimeout(600);

  const screen = () => p.evaluate(() => {
    const vis = (n) => n && n.getClientRects().length > 0;
    const fin = document.getElementById('histFinLine');
    const cont = Array.from(document.querySelectorAll('#continueWrap .lib-item')).filter(vis)
      .map((li) => (li.textContent || '').replace(/\s+/g, ' ').trim());
    const store = (() => {
      try {
        return (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').hist || [])
          .map((r) => ({ id: r.id, t: r.t, done: r.done === true }));
      } catch (e) { return []; }
    })();
    return { fin: fin ? (fin.textContent || '').replace(/\s+/g, ' ').trim() : '', cont, store };
  });

  const start = await screen();
  assert.equal(start.fin, '0 / 2 finished', 'the card starts with nothing finished: ' + JSON.stringify(start.fin));
  assert.equal(start.cont.length, 2, 'and both rows are waiting to be continued: ' + JSON.stringify(start.cont));

  await p.click('#continueWrap .lib-item:nth-of-type(1) .lib-open');
  await p.waitForTimeout(1500);

  // The video plays to its end: the same three messages a real player posts.
  await p.evaluate(() => {
    const f = document.querySelector('#frameBox iframe');
    if (!f) throw new Error('no player iframe to send the messages from');
    const send = (data) => window.dispatchEvent(new MessageEvent('message', {
      data, origin: 'https://www.youtube-nocookie.com', source: f.contentWindow
    }));
    send({ event: 'onStateChange', info: 1 });
    send({ event: 'infoDelivery', info: { currentTime: 300, duration: 300, playerState: 0 } });
    send({ event: 'onStateChange', info: 0 });
  });
  await p.waitForTimeout(2500);

  const ended = await screen();
  const row = ended.store.find((r) => r.id === 'aaaaaaaaaaa') || {};
  assert.equal(row.done, true, 'the app marked the video finished in its own store: ' + JSON.stringify(ended.store));

  assert.equal(ended.fin, '1 / 2 finished',
    'the line under History counts the video that just finished, without a reload: ' + JSON.stringify(ended.fin));
  assert.equal(ended.cont.length, 1,
    'and the finished video is no longer offered to continue: ' + JSON.stringify(ended.cont));
  assert.match(ended.cont[0], /Stopped halfway/, 'the row left is the one still half watched: ' + JSON.stringify(ended.cont));
  console.log('w27: finished -> the card says 1 / 2 and drops the row, no reload');
}).catch((e) => { console.error('GUARD-FAIL', (e && e.message) || e); process.exit(1); });
