// Round 9612: the "Around this time" card opened with "Now: Evening · 0 in history" on a device whose
// history held nothing at that time of day - a zero where a state belongs, and the paragraph under it
// already said "Nothing in your history from this time of day yet." The count appears only when there is
// one; with none the line names the time of day and stops. The bars above keep their zeros on purpose:
// they are a distribution, and a bucket holding nothing is a real reading there.
// The fixture does not depend on the hour this test runs: the empty case asserts the shape of the line,
// and the counted case seeds one video in each of the four buckets, so whichever bucket is current holds
// exactly one.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const seed = async (lang, hist) => {
    await p.evaluate((s) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ hist: s.hist }));
    }, { lang, hist });
    await boot();
    return p.evaluate(() => {
      const card = document.getElementById('aroundCard');
      if (card && !card.open) card.open = true;
      const el = document.getElementById('arNow');
      const msg = document.getElementById('arMsg');
      const list = document.getElementById('arList');
      return {
        now: el ? el.textContent.replace(/\u00a0/g, ' ').trim() : null,
        empty: list ? (list.textContent || '').replace(/\s+/g, ' ').trim() : '',
        bars: Array.from(document.querySelectorAll('#arBars .ar-b')).map((r) => r.textContent.replace(/\s+/g, ' ').trim())
      };
    });
  };

  const empty = await seed('en', []);
  assert.ok(empty.now, 'the line is on screen');
  assert.match(empty.now, /^Now: (Morning|Afternoon|Evening|Night)$/, 'with no history at this time of day the line names the time of day and stops, got "' + empty.now + '"');
  assert.ok(!/0 in history/.test(empty.now), 'and claims no count of zero, got "' + empty.now + '"');
  assert.match(empty.empty, /Nothing in your history from this time of day yet\./, 'the paragraph under it already states the empty case, got "' + empty.empty + '"');
  assert.equal(empty.bars.length, 4, 'the four bucket bars are still there, got ' + JSON.stringify(empty.bars));
  assert.ok(empty.bars.every((b) => /0$/.test(b)), 'and a bucket holding nothing still reads 0 in the distribution, got ' + JSON.stringify(empty.bars));

  // One video in each bucket: whichever one is current holds exactly one, so the count is on the line
  // whatever hour this runs at.
  const hist = [
    { id: 'aaaaaaaaaaa', title: 'Morning one', ts: new Date('2026-12-01T08:00:00').getTime() },
    { id: 'bbbbbbbbbbb', title: 'Afternoon one', ts: new Date('2026-12-01T13:00:00').getTime() },
    { id: 'ccccccccccc', title: 'Evening one', ts: new Date('2026-12-01T19:00:00').getTime() },
    { id: 'ddddddddddd', title: 'Night one', ts: new Date('2026-12-01T23:00:00').getTime() }
  ];
  const full = await seed('en', hist);
  assert.match(full.now, /^Now: (Morning|Afternoon|Evening|Night) \u00b7 1 in history$/, 'a bucket holding one video says so, got "' + full.now + '"');

  const hiEmpty = await seed('hi', []);
  assert.match(hiEmpty.now, /^\u0905\u092d\u0940: /, 'the Hindi line names the time of day, got "' + hiEmpty.now + '"');
  assert.ok(!/0 in history/.test(hiEmpty.now), 'and claims no zero in Hindi either, got "' + hiEmpty.now + '"');
  const guEmpty = await seed('gu', []);
  assert.match(guEmpty.now, /^\u0ab9\u0aae\u0aa3\u0abe\u0a82: /, 'the Gujarati line names the time of day, got "' + guEmpty.now + '"');
  assert.ok(!/0 in history/.test(guEmpty.now), 'and claims no zero in Gujarati either, got "' + guEmpty.now + '"');
  console.log('PASS the around-this-time line names the time of day when it has nothing to count');
});
