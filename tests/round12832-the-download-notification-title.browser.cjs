// A notification for one finished download has a singular body and a plural title.
//
// Round 12786 gave the body its count: one finished download reads "1 डाउनलोड पूरा हुआ।". The title above it stayed the
// fixed plural row, so a single download arrives as "डाउनलोड पूरे हुए" over a sentence that says one. Both lines are
// asked of the app here, and the pair is asserted together - a title and a body that disagree is the defect.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('./round538-harness.cjs');

const TITLE_ONE = 'डाउनलोड पूरा हुआ';
const TITLE_TWO = 'डाउनलोड पूरे हुए';
const BODY_ONE = '1 डाउनलोड पूरा हुआ।';
const GU_TITLE_ONE = '"Download finished": ["डाउनलोड पूरा हुआ", "ડાઉનલોડ પૂરું થયું"]';

test(async ({ p, boot }) => {
  await p.route('https://vp-downloader.onrender.com/health', (r) => r.fulfill({ status: 200, body: 'ok' }));
  await p.evaluate(() => localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'hi', langPick360: true, lowFxHinted: true })));
  await boot();

  const said = await p.evaluate(() => (typeof window.__vpDlDoneTitle8728 === 'function'
    ? { one: window.__vpDlDoneTitle8728(1), two: window.__vpDlDoneTitle8728(2), bodyOne: window.__vpDlDoneMsg8728(1, 0) }
    : { missing: true }));
  if (process.env.VP_DLTITLE_REPORT) console.log('DLTITLE ' + JSON.stringify(said));

  assert.equal(said.missing, undefined, 'the app chooses the title in one place a guard can ask: ' + JSON.stringify(said));
  assert.equal(said.one, TITLE_ONE, 'one finished download is titled in the singular: ' + JSON.stringify(said.one));
  assert.equal(said.two, TITLE_TWO, 'two are titled in the plural: ' + JSON.stringify(said.two));

  // The pair is the claim: a notification must not say one in the title and another in the body.
  assert.equal(said.bodyOne, BODY_ONE, 'and the body still agrees with it: ' + JSON.stringify(said.bodyOne));
  assert.equal(/^1\b/.test(said.bodyOne) && said.one === TITLE_ONE, true, 'title and body for one download agree: ' + JSON.stringify(said));

  const root = path.join(__dirname, '..');
  // Round 13001 (w2): the bundle the page loads, through the reader the app's own tests use.
  const namedScripts = require('./page-source.cjs').namedScripts();
  const named = namedScripts.filter((n) => /^app-1\.[0-9a-f]{10}\.js$/.test(n))[0];
  assert.ok(named, 'the page names an app-1 bundle: ' + JSON.stringify(namedScripts));
  const dict = fs.readFileSync(path.join(root, named), 'utf8').replace(/\\u([0-9a-fA-F]{4})/g, (m, h) => String.fromCharCode(parseInt(h, 16)));
  assert.notEqual(dict.indexOf(GU_TITLE_ONE), -1, 'the singular title travels with its Gujarati row: ' + JSON.stringify(GU_TITLE_ONE));

  console.log('PASS one finished download is titled and worded in the singular, in both languages');
});
