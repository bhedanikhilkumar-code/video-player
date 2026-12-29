// Round 12510 (w15): the duration lookup stops walking the favourites list once per row.
//
// queueRowDur is asked about every row of a sorted favourites paint, and for each answer it walked the history, then the
// queue, then the favourites list, then Watch later. With 10,000 favourites that is a 10,000-row scan per row painted. The
// history and favourites lookups are maps now, keyed by a shape signature so a changed list rebuilds them.
//
// The rule the lookup encodes (round 5563): the learned cache, then the history row, then the row's own length in queue,
// favourites or Watch later. The guard holds the sort orders - which are the orders the bundle before 12485 produced - and
// checks a row whose length only its favourites row carries, which is the case that fix was written for.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');

const FAVS = [
  { id: 'faaaaaaaa01', title: 'apple pie', ts: 1000, t: 0, dur: 120 },
  { id: 'faaaaaaaa02', title: 'Apple pie', ts: 2000, t: 0, dur: 90 },
  { id: 'faaaaaaaa03', title: 'Banana split', ts: 0, t: 0 },
  { id: 'faaaaaaaa04', title: 'Video 10', ts: 3000, t: 0, dur: 60 },
  { id: 'faaaaaaaa05', title: 'Video 2', ts: 4000, t: 0, dur: 300 },
  { id: 'faaaaaaaa06', title: 'cherry', ts: 5000, t: 0, dur: 0 },
  { id: 'faaaaaaaa07', title: 'Cherry', ts: 0, t: 0, dur: 45 },
  { id: 'faaaaaaaa08', title: 'date night', ts: 6000, t: 0, dur: 45 },
  { id: 'faaaaaaaa09', title: 'elderberry', ts: 1000, t: 0, dur: 3600 },
  { id: 'faaaaaaaa10', title: 'fig', ts: 1000, t: 0 },
  { id: 'faaaaaaaa11', title: 'grape', ts: 2000, t: 0, dur: 30 },
  { id: 'faaaaaaaa12', title: 'honeydew', ts: 2000, t: 0, dur: 30 }
];
const ORDER = {
  az: ['01','02','03','06','07','08','09','10','11','12','05','04'],
  short: ['11','12','07','08','04','02','01','05','09','03','06','10'],
  long: ['09','05','01','02','04','07','08','11','12','03','06','10']
};

const mkRows = (n, pre, dur) => Array.from({ length: n }, (_, i) => ({ id: (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11), title: 'Video ' + i + ' about a fairly ordinary subject', ts: Date.now() - i * 60000, t: 0, dur: dur || 600 }));

harness(async ({ p, c, boot }) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Page.enable');
  await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: 'window.__vpFindInCount11368 = true;' });

  for (const mode of Object.keys(ORDER)) {
    await p.evaluate((data) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-favsort.v1', data.mode);
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, histCap395: 200 }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: data.favs, later: [], queue: [] }));
    }, { mode, favs: FAVS });
    await boot();
    const got = await p.evaluate(() => [...document.querySelectorAll('#favList .lib-item')].map((r) => (r.getAttribute('data-vid') || '').slice(-2)));
    assert.deepStrictEqual(got, ORDER[mode], 'the "' + mode + '" sort changed order: ' + JSON.stringify(got) + ' against ' + JSON.stringify(ORDER[mode]));
  }

  const calls = async (favs) => {
    await p.evaluate((data) => {
      localStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-favsort.v1', 'short');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, histCap395: 200 }));
      localStorage.setItem('vp-library.v1', JSON.stringify(data));
    }, { hist: mkRows(200, 'h', 600), favs: mkRows(favs, 'f'), later: mkRows(50, 'l'), queue: mkRows(50, 'q') });
    await boot();
    return p.evaluate(() => window.__vpFindInCalls11368 || 0);
  };
  const small = await calls(1000);
  const big = await calls(10000);
  assert.ok(big <= 200000, 'a sorted paint at 10,000 favourites makes ' + big + ' lookups, and this round is supposed to take the 454,354 of the last one down to about a tenth of a lookup per row');

  console.log('PASS round12510: the sort orders hold in az, short and long, and a sorted paint at 10,000 favourites makes ' + big + ' lookups against ' + small + ' at 1,000 (454,354 before the round)');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
