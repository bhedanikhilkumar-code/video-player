// The download result sentences agree with their count, and each language ends them the same way.
//
// Measured before this: with one download finished the notification body read "1 डाउनलोड पूरे हुए." and
// "1 ડાઉનલોડ પૂરા થયા." - the verb agreeing with a plural noun while the number says one. The same four sentences also
// ended three ways: one Hindi danda, three ASCII full stops in Hindi, full stops in Gujarati.
//
// The sentences are asked of the app itself, not read out of a file: one function chooses them, so the count decides the
// grammar and a guard can call it with a count. The Gujarati half is read out of the bundle this tree ships, decoded, so
// the rows travel with the commit.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('./round538-harness.cjs');

const HI_ONE = '1 डाउनलोड पूरा हुआ।';
const HI_TWO = '2 डाउनलोड पूरे हुए।';
const GU_ONE = '{done} ડાઉનલોડ પૂરો થયો.';
const GU_TWO = '{done} ડાઉનલોડ પૂરા થયા.';

test(async ({ p, boot }) => {
  await p.route('https://vp-downloader.onrender.com/health', (r) => r.fulfill({ status: 200, body: 'ok' }));
  await p.evaluate(() => localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'hi', langPick360: true, lowFxHinted: true, dlAlert355: true })));
  await boot();

  const said = await p.evaluate(() => (typeof window.__vpDlDoneMsg8728 === 'function'
    ? { one: window.__vpDlDoneMsg8728(1, 0), two: window.__vpDlDoneMsg8728(2, 0), mixed: window.__vpDlDoneMsg8728(2, 1) }
    : { missing: true }));
  if (process.env.VP_DLSTR_REPORT) console.log('DLSTR ' + JSON.stringify(said));

  assert.equal(said.missing, undefined, 'the app chooses the sentence in one place a guard can ask: ' + JSON.stringify(said));
  assert.equal(said.one, HI_ONE, 'one finished download reads as a singular, in Hindi: ' + JSON.stringify(said.one));
  assert.equal(said.two, HI_TWO, 'two read as a plural, in Hindi: ' + JSON.stringify(said.two));
  assert.equal(said.mixed, 'पूर्ण: 2 · विफल: 1', 'the counted mixed sentence is still the invariant label pair: ' + JSON.stringify(said.mixed));

  // One terminal mark per language: the danda in Hindi, the full stop in Gujarati.
  for (const [name, text] of [['one', said.one], ['two', said.two]]) {
    assert.equal(text.slice(-1), '।', 'the Hindi ' + name + ' sentence ends with the danda: ' + JSON.stringify(text));
  }

  // Round 12947 (w2): this guard asked the two chooser functions and never the notification, so a caller that dropped a
  // count kept it green - measured, with the caller passing failed-1, this guard passed while the notification for two
  // finished and one failed read "2 डाउनलोड पूरे हुए।" and said nothing about the failure. Round 12871 caught that
  // mutation only because both of its cases have no failures in them. The mixed sentence is asked of the notification now.
  const mixed = await p.evaluate(() => {
    const got = [];
    function FakeNotification(title, opts) { got.push({ title: title, body: opts && opts.body }); }
    FakeNotification.permission = 'granted';
    window.Notification = FakeNotification;
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    window.__vpDlQDrained355(2, 1);
    return got;
  });
  assert.equal(mixed.length, 1, 'a batch with a failure raises one notification: ' + JSON.stringify(mixed));
  assert.equal(mixed[0].body, 'पूर्ण: 2 · विफल: 1', 'and the body a person receives names both counts: ' + JSON.stringify(mixed[0]));
  assert.equal(mixed[0].title, 'डाउनलोड पूरे हुए', 'with the plural title over it: ' + JSON.stringify(mixed[0]));

  const root = path.join(__dirname, '..');
  // Round 13001 (w2): the bundle the page loads, through the reader the app's own tests use.
  const namedScripts = require('./page-source.cjs').namedScripts();
  const named = namedScripts.filter((n) => /^app-1\.[0-9a-f]{10}\.js$/.test(n))[0];
  assert.ok(named, 'the page names an app-1 bundle: ' + JSON.stringify(namedScripts));
  const dict = fs.readFileSync(path.join(root, named), 'utf8').replace(/\\u([0-9a-fA-F]{4})/g, (m, h) => String.fromCharCode(parseInt(h, 16)));

  for (const [name, row] of [['singular', GU_ONE], ['plural', GU_TWO]]) {
    assert.notEqual(dict.indexOf(row), -1, 'the Gujarati ' + name + ' row travels with this commit: ' + JSON.stringify(row));
    assert.equal(row.slice(-1), '.', 'and it ends with the full stop Gujarati uses: ' + JSON.stringify(row));
  }
  assert.notEqual(dict.indexOf('"The download failed.": ["डाउनलोड विफल हुआ।"'), -1, 'the failed sentence ends with the danda too');
  assert.notEqual(dict.indexOf('"All {failed} downloads failed.": ["सभी {failed} डाउनलोड विफल हुए।"'), -1, 'and so does the all-failed one');

  console.log('PASS the download result sentences agree with their count, in both languages and one terminal mark each');
});
