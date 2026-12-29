// Round 12871 (guard): the notification a person actually receives carries the title its count asks for.
//
// Round 12832 gave the download notification a singular title for one finished download, and its guard asks the two
// functions that choose the words (__vpDlDoneTitle8728, __vpDlDoneMsg8728). That guard is blind to the line that builds
// the notification: if the caller went back to a fixed title, both functions would still answer correctly and 12832
// would stay green while every person saw the plural again. Measured by mutation - the caller changed to a fixed plural
// title leaves 12832 green.
//
// This drives the real path: it stubs the browser's Notification, makes the page hidden (the alert only fires in a
// background tab) with permission granted, calls the queue-drained hook, and reads the title and body the notification was
// built with. The pair is asserted together, because a title and a body that disagree is the defect.
const assert = require('node:assert/strict');
const test = require('./round538-harness.cjs');

const TITLE_ONE = 'डाउनलोड पूरा हुआ';
const TITLE_TWO = 'डाउनलोड पूरे हुए';
const BODY_ONE = '1 डाउनलोड पूरा हुआ।';
const BODY_TWO = '2 डाउनलोड पूरे हुए।';

test(async ({ p, boot }) => {
  await p.route('https://vp-downloader.onrender.com/health', (r) => r.fulfill({ status: 200, body: 'ok' }));
  await p.evaluate(() => localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'hi', langPick360: true, lowFxHinted: true, dlAlert355: true })));
  await boot();

  const fired = await p.evaluate(() => {
    const got = [];
    function FakeNotification(title, opts) { got.push({ title: title, body: opts && opts.body, tag: opts && opts.tag }); }
    FakeNotification.permission = 'granted';
    window.Notification = FakeNotification;
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    if (typeof window.__vpDlQDrained355 !== 'function') return { missing: true };
    window.__vpDlQDrained355(1, 0);
    window.__vpDlQDrained355(2, 0);
    return { got: got, hidden: document.hidden, permission: window.Notification.permission };
  });

  assert.equal(fired.missing, undefined, 'the queue-drained alert is reachable: ' + JSON.stringify(fired));
  assert.equal(fired.got.length, 2, 'one notification per finished batch, and no more: ' + JSON.stringify(fired.got));
  assert.equal(fired.got[0].title, TITLE_ONE, 'one finished download arrives titled in the singular: ' + JSON.stringify(fired.got[0]));
  assert.equal(fired.got[0].body, BODY_ONE, 'with the body that says one, in the same notification: ' + JSON.stringify(fired.got[0]));
  assert.equal(fired.got[1].title, TITLE_TWO, 'two arrive titled in the plural: ' + JSON.stringify(fired.got[1]));
  assert.equal(fired.got[1].body, BODY_TWO, 'with the body that says two: ' + JSON.stringify(fired.got[1]));
  assert.equal(fired.got[0].tag, fired.got[1].tag, 'and both replace the same notification rather than stacking: ' + JSON.stringify(fired.got));

  // the words the notification carries are the app's, not this stub's: ask the app's own chooser for the same counts
  const asked = await p.evaluate(() => ({ one: window.__vpDlDoneTitle8728(1), two: window.__vpDlDoneTitle8728(2) }));
  assert.equal(asked.one, fired.got[0].title, 'the title the notification was built with is the one the app chooses: ' + JSON.stringify(asked));
  assert.equal(asked.two, fired.got[1].title, 'and the plural is the same in both places: ' + JSON.stringify(asked));

  console.log('PASS one=' + JSON.stringify(fired.got[0]) + ' two=' + JSON.stringify(fired.got[1]));
}).catch((e) => { console.error(e); process.exitCode = 1; });
