// Round 10908 (w15): a closed card's picker holds no options until the card is opened.
//
// #reviewCard and #todayCard are closed <details>, and each filled a <select> with one option per favourite at load -
// 20,602 options in a 10,000-favourite library, none of them visible, on a page whose every tap costs time in proportion
// to its node count. The behaviour a person depends on: opening the card still offers every video, the picker still adds
// the one chosen, and focusing the select fills it too.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');

const mkRows = (n, pre) => Array.from({ length: n }, (_, i) => ({ id: (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11), title: 'Video ' + i, ts: Date.now() - i * 60000, t: 0, dur: 600 }));

harness(async ({ p, boot }) => {
  await p.evaluate((data) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, histCap395: 200 }));
    localStorage.setItem('vp-library.v1', JSON.stringify(data));
  }, { hist: mkRows(200, 'h'), favs: mkRows(3000, 'f'), later: mkRows(50, 'l'), queue: mkRows(50, 'q') });
  await boot();

  const closed = await p.evaluate(() => ({
    rv: document.getElementById('rvPick').options.length,
    td: document.getElementById('tdPick').options.length,
    nodes: document.getElementsByTagName('*').length,
    rvOpen: document.getElementById('reviewCard').open,
    tdOpen: document.getElementById('todayCard').open,
  }));
  assert.strictEqual(closed.rvOpen, false, 'the review card is open at load, so this test says nothing');
  assert.strictEqual(closed.tdOpen, false, "today's card is open at load, so this test says nothing");
  assert.ok(closed.rv <= 1, 'the closed review card already holds ' + closed.rv + ' options');
  assert.ok(closed.td <= 1, "the closed today's card already holds " + closed.td + ' options');
  assert.ok(closed.nodes < 16000, 'the page still carries ' + closed.nodes + ' nodes with both cards closed');

  const opened = await p.evaluate(async () => {
    const card = document.getElementById('reviewCard');
    card.querySelector('summary').click();
    await new Promise((r) => setTimeout(r, 400));
    const s = document.getElementById('rvPick');
    const out = { rv: s.options.length, first: s.options[1] ? s.options[1].textContent : '' };
    s.value = s.options[1].value;
    document.getElementById('rvAdd').click();
    await new Promise((r) => setTimeout(r, 300));
    out.msg = document.getElementById('rvMsg').textContent;
    return out;
  });
  // 3,300 videos are known to the page at this store - 3,000 favourites, 200 history, 50 watch later, 50 queue - plus the placeholder.
  assert.strictEqual(opened.rv, 3301, 'opening the card offered ' + opened.rv + ' options for the 3,300 videos the page knows');
  assert.ok(/^Video /.test(opened.first), 'the picker does not name the videos: ' + JSON.stringify(opened.first));
  assert.ok(/Added for review/.test(opened.msg || ''), 'picking a video and adding it did not work: ' + JSON.stringify(opened.msg));

  const focused = await p.evaluate(async () => {
    const td = document.getElementById('todayCard');
    td.querySelector('summary').click();
    await new Promise((r) => setTimeout(r, 400));
    return document.getElementById('tdPick').options.length;
  });
  assert.strictEqual(focused, 3301, "today's picker offered " + focused + ' options for the 3,300 videos the page knows');

  console.log('PASS round10908: closed ' + closed.rv + '/' + closed.td + ' options and ' + closed.nodes + ' nodes, open ' + opened.rv + ' options, add worked');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
