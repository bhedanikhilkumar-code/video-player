// Round 12895: the playback-ended chip says whether the browser will deliver the alert.
//
// The twin of round 12885. That round fixed the Download queue's bell chip, which read "on" whenever the choice was on and
// promised an alert the browser would never deliver; this chip on the queue's options row is built the same way and had
// the same defect. Measured before this round: with permission denied the chip still read "Alert at the end: on" with
// aria-pressed true.
//
// The chip is measured in all three languages through the app's own language button, so the two new sentences are proved
// on the surface a person reads rather than only as dictionary rows. The one sentence not rendered here is the Gujarati
// "needs permission", which is checked as a row in the shipped bundle instead - the weaker half, named as such.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('./round538-harness.cjs');

const HI_ON = 'अंत में सूचना: चालू';
const HI_OFF = 'अंत में सूचना: बंद';
const HI_BLOCKED = 'अंत में सूचना: अवरुद्ध';
const HI_NEEDS = 'अंत में सूचना: अनुमति चाहिए';
const GU_BLOCKED = 'અંતે સૂચના: અવરોધિત';
const GU_NEEDS = 'અંતે સૂચના: પરવાનગી જોઈએ';

test(async ({ p, boot }) => {
  await p.route('https://vp-downloader.onrender.com/health', (r) => r.fulfill({ status: 200, body: 'ok' }));
  await p.addInitScript(() => { function FakeNotification() {} FakeNotification.permission = 'denied'; window.Notification = FakeNotification; });
  await p.evaluate(() => localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'hi', langPick360: true, lowFxHinted: true, qEndAlert355: true })));
  await boot();

  const chip = () => p.evaluate(() => {
    const b = document.getElementById('qEndAlertBtn355');
    if (!b) return { missing: true };
    return { text: b.textContent.replace(/^\uD83D\uDD14 /, ''), pressed: b.getAttribute('aria-pressed'), label: b.getAttribute('aria-label') };
  });
  const setPermission = (perm) => p.evaluate((pm) => { window.Notification.permission = pm; document.dispatchEvent(new Event('visibilitychange')); }, perm);

  const denied = await chip();
  assert.equal(denied.missing, undefined, 'the playback chip is on the page: ' + JSON.stringify(denied));
  assert.equal(denied.text, HI_BLOCKED, 'with notifications blocked the chip says so instead of "on": ' + JSON.stringify(denied));
  assert.equal(denied.pressed, 'true', 'and the person\'s choice is still on: ' + JSON.stringify(denied));
  assert.equal(denied.label, HI_BLOCKED, 'the accessible name says what the visible text says: ' + JSON.stringify(denied));

  await setPermission('default');
  await p.waitForTimeout(300);
  const unasked = await chip();
  assert.equal(unasked.text, HI_NEEDS, 'never asked, it asks rather than promising: ' + JSON.stringify(unasked));

  await setPermission('granted');
  await p.waitForTimeout(300);
  const granted = await chip();
  assert.equal(granted.text, HI_ON, 'granted, it says on again: ' + JSON.stringify(granted));

  await p.evaluate(() => document.getElementById('qEndAlertBtn355').click());
  await p.waitForTimeout(300);
  const off = await chip();
  assert.equal(off.text, HI_OFF, 'and turning it off still says off: ' + JSON.stringify(off));
  assert.equal(off.pressed, 'false', 'with the press state off: ' + JSON.stringify(off));

  // back on, then the language button: Hindi -> Gujarati -> English -> Hindi
  await p.evaluate(() => document.getElementById('qEndAlertBtn355').click());
  await p.waitForTimeout(300);
  await setPermission('denied');
  await p.waitForTimeout(300);
  // Round 12907 (w2): the language swap is not instant on a loaded machine - measured at 3.6 s and 5.7 s under a
  // 6x CPU throttle - so this waits for the chip to show the new language instead of sleeping for 700 ms. Waiting on
  // the stored language is not enough: prefs.lang flips on the click and the page repaints seconds later, so a guard
  // that waits for the store still reads the previous language off the screen. Wait for what you assert.
  const nextLang = async () => {
    const before = await p.evaluate(() => document.getElementById('qEndAlertBtn355').textContent);
    await p.evaluate(() => document.getElementById('langBtn').click());
    try {
      await p.waitForFunction((b) => document.getElementById('qEndAlertBtn355').textContent !== b, before, { timeout: 45000 });
    } catch (e) {
      const now = await p.evaluate(() => document.getElementById('qEndAlertBtn355').textContent);
      assert.fail('the chip did not change language within 45 s: it still reads ' + JSON.stringify(now) + ' and read ' + JSON.stringify(before) + ' before the click');
    }
    await p.waitForTimeout(150);
  };
  await nextLang();
  const gu = await chip();
  assert.equal(gu.text, GU_BLOCKED, 'the blocked sentence is rendered in Gujarati too: ' + JSON.stringify(gu));
  await nextLang();
  const en = await chip();
  assert.equal(en.text, 'Alert at the end: blocked', 'and in English, which is the language the keys are written in: ' + JSON.stringify(en));
  await setPermission('default');
  await p.waitForTimeout(300);
  const enNeeds = await chip();
  assert.equal(enNeeds.text, 'Alert at the end: needs permission', 'the second new sentence is rendered in English too: ' + JSON.stringify(enNeeds));

  const root = path.join(__dirname, '..');
  // Round 13001 (w2): the bundle the page loads, through the reader the app's own tests use.
  const namedScripts = require('./page-source.cjs').namedScripts();
  const named = namedScripts.filter((n) => /^app-1\.[0-9a-f]{10}\.js$/.test(n))[0];
  assert.ok(named, 'the page names an app-1 bundle: ' + JSON.stringify(namedScripts));
  const dict = fs.readFileSync(path.join(root, named), 'utf8');
  assert.notEqual(dict.indexOf(GU_NEEDS), -1, 'the one sentence not rendered in Gujarati travels as a row: ' + JSON.stringify(GU_NEEDS));

  console.log('PASS gu=' + JSON.stringify(gu) + ' en=' + JSON.stringify(en) + ' enNeeds=' + JSON.stringify(enNeeds) + ' blocked=' + JSON.stringify(denied) + ' needs=' + JSON.stringify(unasked) + ' on=' + JSON.stringify(granted) + ' off=' + JSON.stringify(off));
}).catch((e) => { console.error(e); process.exitCode = 1; });
