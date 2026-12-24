// Round ROUND (w19): the Copy matches chip is offered only when the search matched something.
// Measured before this round: with one favourite in the library and the query "zzzznomatch" the search line said
// "Nothing matches. Try another word." and the chip was still on screen; tapping it answered "Nothing matches to copy."
const R = '/home/sandbox/w19land/tests/';
const assert = require('node:assert/strict');

require(R + 'round538-harness.cjs')(async ({ p, boot }) => {
  const fake = require(R + 'fake-player-iframe.cjs');
  const play = require(R + 'play-link.cjs');
  await p.setViewportSize({ width: 390, height: 844 });
  await p.context().route('**/oembed**', (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ title: 'Searchable lecture about waves', author_name: 'Probe' }) }));
  await boot();
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await boot();
  await fake.install(p);
  await play.playLink(p);
  await p.waitForTimeout(1500);
  await p.evaluate(() => { const b = document.getElementById('favBtn'); if (b) { b.scrollIntoView({ block: 'center' }); b.click(); } });
  await p.waitForTimeout(1000);

  const search = async (q) => {
    await p.evaluate((v) => { const s = document.getElementById('libSearch'); s.value = v; s.dispatchEvent(new Event('input', { bubbles: true })); }, q);
    await p.waitForTimeout(1000);
    return p.evaluate(() => {
      const c = document.getElementById('libCopyMatchBtn');
      const r = c.getBoundingClientRect();
      return { hidden: c.hidden, h: Math.round(r.height), msg: (document.getElementById('libSearchMsg') || {}).textContent || '' };
    });
  };

  const none = await search('zzzznomatch');
  assert.equal(none.hidden, true, 'a search that matches nothing does not offer Copy matches: ' + JSON.stringify(none));

  const some = await search('fake');
  assert.equal(some.hidden, false, 'a search that matches offers it: ' + JSON.stringify(some));
  assert.ok(some.h >= 40, 'and it is a real target when it is offered: ' + some.h + 'px');

  const cleared = await search('');
  assert.equal(cleared.hidden, true, 'an empty search box does not offer it either: ' + JSON.stringify(cleared));

  console.log('PASS copy-match-visible none=' + JSON.stringify(none) + ' some=' + JSON.stringify(some));
});
