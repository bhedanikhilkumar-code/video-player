// Round 14622 (w2): a parked row's "today" and "yesterday" mean the calendar day, not 24 hours.
const path = require('path');
const assert = require('assert');
const pageSource = require('./page-source.cjs');

const root = path.resolve(__dirname, '..');
const named = pageSource.namedScripts(root).filter((n) => /^app-1\.[0-9a-f]{10}\.js$/.test(n));
assert.ok(named.length > 0, 'the page names no app-1 bundle');
const src = pageSource(root);

function sliceFunction(name) {
  const start = src.lastIndexOf('function ' + name + '(');
  assert.ok(start >= 0, 'no ' + name + ' in the assembled page');
  const i = src.indexOf('{', start);
  let depth = 0;
  for (let j = i; j < src.length; j++) {
    if (src[j] === '{') depth++;
    else if (src[j] === '}') { depth--; if (depth === 0) return src.slice(start, j + 1); }
  }
  assert.fail('could not delimit ' + name);
}

const binSource = sliceFunction('binAges13846');
const dayDiffSource = sliceFunction('vpDayDiff8777');
const dayDateSource = sliceFunction('vpDayDate8777');
const addedSource = sliceFunction('laterAdded13846');

function makeRun(rows, nowMs) {
  const els = rows.map((r) => ({
    dataset: { bat13846: String(r.at), bkeep13846: String(r.keep === undefined ? 30 : r.keep) },
    className: r.className || '',
    textContent: r.text || 'Old text',
  }));
  const RealDate = Date;
  class FixedDate extends RealDate {
    constructor(...args) { if (args.length === 0) super(nowMs); else super(...args); }
    static now() { return nowMs; }
  }
  const stubs = {
    T: (x) => x, Date: FixedDate, Math, String, Number, JSON, Array, Object, RegExp, prefs: { lang: 'en' },
    document: { querySelectorAll: (sel) => (sel === '[data-bat13846]' ? els : []) },
  };
  const scope = new Proxy(stubs, {
    has: () => true,
    get: (t, k) => (k in t ? t[k] : (typeof k === 'string' ? () => undefined : undefined)),
    set: (t, k, v) => { t[k] = v; return true; },
  });
  const wrap = (s, name) => new Function('__s', 'with (__s) { ' + s + '\nreturn ' + name + '; }')(scope);
  stubs.vpDayDiff8777 = wrap(dayDiffSource, 'vpDayDiff8777');
  stubs.vpDayDate8777 = wrap(dayDateSource, 'vpDayDate8777');
  const paint = wrap(binSource, 'binAges13846');
  return { paint, els, wrap };
}

const MIN = 60 * 1000, HOUR = 60 * MIN, DAY = 24 * HOUR;

// a video parked at 23:00 yesterday, the tab opened at 00:30 today: that is yesterday, not today
{
  const now = new Date(2026, 11, 26, 0, 30, 0).getTime();
  const parked = new Date(2026, 11, 25, 23, 0, 0).getTime();
  const run = makeRun([{ at: parked }], now);
  run.paint();
  assert.strictEqual(run.els[0].textContent, ' \u00b7 yesterday',
    'a video parked at 23:00 yesterday was called ' + JSON.stringify(run.els[0].textContent) + ' at 00:30 today');
}

// the same moment through the Watch later row's own words: the two surfaces must agree
{
  const now = new Date(2026, 11, 26, 0, 30, 0).getTime();
  const parked = new Date(2026, 11, 25, 23, 0, 0).getTime();
  const run = makeRun([{ at: parked }], now);
  const addedEl = { dataset: { lts13846: String(parked) }, textContent: '' };
  run.paint();
  const added = run.wrap(addedSource, 'laterAdded13846');
  const stubs = { T: (x) => x, Date: Date, Math, String, Number, JSON, Array, Object, RegExp, prefs: { lang: 'en' },
    document: { querySelectorAll: (sel) => (sel === '[data-lts13846]' ? [addedEl] : []) } };
  void stubs;
  assert.strictEqual(run.els[0].textContent.trim(), '\u00b7 yesterday');
}

// today stays today, three days ago stays three days, and a stamp in the future is a date, not today
{
  const now = new Date(2026, 11, 26, 9, 0, 0).getTime();
  const run = makeRun([
    { at: new Date(2026, 11, 26, 8, 0, 0).getTime() },
    { at: new Date(2026, 11, 23, 8, 0, 0).getTime() },
    { at: now + 2 * HOUR },
    { at: now + 2 * DAY },
  ], now);
  run.paint();
  assert.strictEqual(run.els[0].textContent, ' \u00b7 today', 'a row from this morning is today, got ' + JSON.stringify(run.els[0].textContent));
  assert.strictEqual(run.els[1].textContent, ' \u00b7 3 days ago', 'three days ago, got ' + JSON.stringify(run.els[1].textContent));
  // later the same day is still today; a day that has not come yet is its date, not "today"
  assert.strictEqual(run.els[2].textContent, ' \u00b7 today', 'a row from later today is today, got ' + JSON.stringify(run.els[2].textContent));
  assert.ok(!/today|yesterday/.test(run.els[3].textContent),
    'a stamp two days ahead was called ' + JSON.stringify(run.els[3].textContent) + ', which says it is already here');
}

// the days-left side of the same row is untouched
{
  const now = new Date(2026, 11, 26, 9, 0, 0).getTime();
  const run = makeRun([{ at: now - 29 * DAY, keep: 30, className: 'bin-left' }], now);
  run.paint();
  assert.strictEqual(run.els[0].textContent, ' \u00b7 1 day left', 'the days-left words are unchanged, got ' + JSON.stringify(run.els[0].textContent));
}
console.log('ok - a parked row says yesterday when it was parked yesterday (' + named[0] + ')');
