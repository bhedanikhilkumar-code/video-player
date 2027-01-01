// Round 14616 (w11): a block the store refused is never said as a block.
//
// The Blocked channels card pushes the name into prefs.r271 and then says "{name} blocked." without asking whether
// savePrefs() took the write. savePrefs() rolls prefs back to the stored copy and speaks the storage warning itself, so
// the store keeps no block and the button goes back to "Block {name}" - but the note that runs first says the channel
// is blocked, and the truth only arrives after it. The same card's removal path already asks: it holds its note until
// saveLib() returns a non-false value (round 7443), and the rating and channel stores were fixed the same way.
//
// The channel is learned the way the app learns it: the embed reports videoData with an author, so the fixture below is
// the same postMessage path a real embed uses. The refused write is a Storage.prototype.setItem that throws for
// vp-prefs.v1 only, so every other store still works. Every note the toast shows during the three seconds after the
// click is collected, because a wrong note is wrong whether or not a right one follows it.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const CH = 'Chan A';
  const body = [
    '<!doctype html><meta charset="utf-8"><script>',
    'function send(o){ parent.postMessage(JSON.stringify(o), "*"); }',
    'function info(){ send({event:"infoDelivery", info:{currentTime:0, duration:100, playerState:1, videoData:{video_id:"dQw4w9WgXcQ", title:"fixture video", author:"' + CH + '"}}}); }',
    'send({event:"onReady"}); info();',
    'setInterval(info, 200);',
    '</' + 'script>'
  ].join('\n');
  await p.route('**youtube-nocookie.com/embed/**', (route) => route.fulfill({ status: 200, contentType: 'text/html', body }));
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(800);
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.click('#loadBtn');
  const deadline = Date.now() + 15000;
  let label = '';
  while (Date.now() < deadline) {
    label = await p.evaluate(() => { const b = document.getElementById('blockAdd271'); return b ? (b.textContent || '').trim() : ''; });
    if (/Block Chan A/.test(label)) break;
    await p.waitForTimeout(200);
  }
  assert.ok(/Block Chan A/.test(label), 'the card offers to block the channel the embed reported, got: ' + JSON.stringify(label));
  await p.evaluate(() => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-prefs.v1') throw new Error('QuotaExceededError'); return orig.call(this, k, v); };
  });
  await p.click('#blockAdd271', { force: true });
  const seen = [];
  const until = Date.now() + 20000;
  while (Date.now() < until) {
    const t = await p.evaluate(() => { const el = document.getElementById('vpToast'); return el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : ''; });
    if (t && seen[seen.length - 1] !== t) seen.push(t);
    if (seen.some((x) => /Could not save/.test(x))) break;
    await p.waitForTimeout(100);
  }
  const out = await p.evaluate(() => {
    const b = document.getElementById('blockAdd271');
    let stored = {};
    try { stored = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}') || {}; } catch (e) { stored = {}; }
    return { label: b ? (b.textContent || '').trim() : '', blocked: !!(stored.r271 && stored.r271.block && stored.r271.block.length) };
  });
  assert.equal(out.blocked, false, 'the store refused the write, so no channel is blocked');
  assert.ok(!seen.some((t) => /Chan A blocked/.test(t)), 'no note says the channel was blocked, saw: ' + JSON.stringify(seen));
  assert.ok(seen.some((t) => /Could not save/.test(t)), 'the refusal is said, saw: ' + JSON.stringify(seen));
  console.log('PASS round 14616: a refused block is not announced as a block');
});
