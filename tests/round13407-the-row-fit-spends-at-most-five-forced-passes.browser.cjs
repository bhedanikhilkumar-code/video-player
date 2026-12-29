// Round 13407 (w15): the recent row's chips were fitted one at a time, and each fit read its chip and then wrote the split, so
// every chip's read landed on a page the previous chip's write had just dirtied. Measured at 10,000 favourites: 474 ms over
// 8 forced passes in that function, 32,088 elements restyled, for five chips; one pass for the whole row - write any old split
// away, read every chip, write every new split - is 117 ms over 4 passes and 7,023 elements.
//
// The row fit may spend at most FIVE forced passes, measured on its own span in a boot trace. That is a budget, not a
// coincidence: a fit that measures and then writes chip by chip pays one flush per chip, and five chips is already more than
// the budget allows. The span is found by the marker the code carries, so this guard reads the same assertion before and after
// the change: on the base the marker is fitWhenShown, after it is fitRowChips13407.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');
const mkRows = (n, pre) => Array.from({ length: n }, (_, i) => ({ id: (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11), title: 'Video ' + i + ' about a fairly ordinary subject whose name is far too long for a two hundred pixel chip', ts: Date.now() - i * 60000, t: 0, dur: 600 }));
const MARKERS = ['fitRowChips13407', 'fitWhenShown'];
const BUDGET = Number(process.env.W15_ROW_FIT_BUDGET || 5);
const SCRIPT = new Set(['FunctionCall', 'EvaluateScript', 'TimerFire', 'EventDispatch', 'v8.callFunction', 'v8.run', 'XHRLoad']);

harness(async ({ p, c, boot }) => {
  await p.evaluate((data) => {
    localStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 200 }));
    localStorage.setItem('vp-library.v1', JSON.stringify(data));
  }, { hist: mkRows(6, 'h'), favs: mkRows(200, 'f'), later: mkRows(5, 'l'), queue: mkRows(5, 'q') });
  // the served page, so a trace line number can be turned into a function: the line the marker sits on, plus the body it opens
  const source = await p.evaluate(async () => (await fetch(location.href)).text());
  const lines = source.split('\n');
  let marker = null, markerLine = -1;
  for (const m of MARKERS) { const at = lines.findIndex((l) => l.indexOf(m) >= 0); if (at >= 0) { marker = m; markerLine = at + 1; break; } }
  assert.ok(marker, 'neither ' + MARKERS.join(' nor ') + ' is in the served page, so this guard cannot find the row fit');
  const cdp = await c.newCDPSession(p);
  const ev = [];
  cdp.on('Tracing.dataCollected', (d) => { if (d.value) ev.push(...d.value); });
  const done = new Promise((r) => cdp.once('Tracing.tracingComplete', r));
  await cdp.send('Tracing.start', { categories: 'devtools.timeline', transferMode: 'ReportEvents' });
  await boot();
  await p.evaluate(() => new Promise((r) => setTimeout(r, 500)));
  await cdp.send('Tracing.end'); await done;
  const timed = ev.filter((e) => typeof e.dur === 'number' && typeof e.ts === 'number');
  const spans = timed.filter((e) => SCRIPT.has(e.name) && e.dur > 0 && e.args && e.args.data && (e.args.data.lineNumber + 1) >= markerLine && (e.args.data.lineNumber + 1) <= markerLine + 90);
  const recalcs = timed.filter((e) => e.name === 'UpdateLayoutTree');
  let inFit = 0, ms = 0, el = 0;
  for (const r of recalcs) {
    const holders = spans.filter((s) => s.ts <= r.ts && r.ts <= s.ts + s.dur);
    if (!holders.length) continue;
    inFit++; ms += r.dur; el += (r.args && r.args.elementCount) || 0;
  }
  assert.ok(inFit <= BUDGET,
    'the recent-row fit forced ' + inFit + ' style passes (' + Math.round(ms / 1000) + ' ms, ' + el + ' elements restyled) against a budget of ' + BUDGET +
    ', so it is still measuring and writing one chip at a time: ' + JSON.stringify({ marker, markerLine, inFit, ms: Math.round(ms / 1000), el }));
  const chips = await p.evaluate(() => Array.from(document.querySelectorAll('#recentRow .chip')).map((c) => c.classList.contains('rr-split')));
  assert.ok(chips.length >= 3, 'the recent row has ' + chips.length + ' chips, so this guard cannot see the case it exists for');
  assert.equal(chips.filter(Boolean).length, chips.length, 'not every chip was fitted: ' + JSON.stringify(chips));
  console.log('PASS round13407: the recent-row fit forced ' + inFit + ' style pass(es) (' + Math.round(ms / 1000) + ' ms, ' + el + ' elements) against a budget of ' + BUDGET + ', found at ' + marker + ' line ' + markerLine + ', and all ' + chips.length + ' chips are split');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
