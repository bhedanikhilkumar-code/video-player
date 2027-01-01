// Round 12485 (w15): the favourites list sorts on keys computed once per row, in the order the comparators produced.
//
// Every mode computed each row's sort key inside the comparator - twice per comparison, and for a 10,000-row list that is
// about 140,000 key computations on every paint. The keys are computed once per row now. The order must be the order the
// comparators gave, so this guard holds all six modes to the orders the old code produced on a list built to be hostile to
// each one: ties, equal keys, a row with no saved time, rows with no length, mixed case, and titles that sort one way
// numerically and another way alphabetically.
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
// captured from the bundle before this round, mode by mode, on exactly this list
const ORDER = {
  new: ['01','02','03','04','05','06','07','08','09','10','11','12'],
  az: ['01','02','03','06','07','08','09','10','11','12','05','04'],
  rate: ['01','02','03','04','05','06','07','08','09','10','11','12'],
  short: ['11','12','07','08','04','02','01','05','09','03','06','10'],
  long: ['09','05','01','02','04','07','08','11','12','03','06','10'],
  old: ['01','09','10','02','11','12','04','05','06','08','03','07']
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
  // 904,364 before this round; what is left is one duration lookup per row, not one per comparison
  assert.ok(big <= 600000, 'a sorted paint at 10,000 favourites makes ' + big + ' lookups, and this round is supposed to halve the 904,364 it was');

  console.log('PASS round12485: all six sort orders unchanged on the hostile list, and a sorted paint at 10,000 favourites makes ' + big + ' lookups against ' + small + ' at 1,000 (904,364 before the round)');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
