// Round 12885: the alert chip says whether the browser will deliver the alert.
//
// The queue's chip read "Alert when done: on" whenever the choice was on, and the alert itself refuses to fire unless the
// browser has granted notifications. Measured on the tree before this round: with permission "denied" - and with
// "default", which is what a choice restored onto a fresh browser looks like - the chip still read "on" with
// aria-pressed true, so it promised an alert that could not arrive.
//
// The chip is measured in all three languages through the app's own language button - Hindi for the four states, then
// Gujarati and English for the blocked sentence and English again for the one that asks for permission - so the new
// sentences are proved on the surface a person reads in the language they read it in. The one row not rendered here is the
// Gujarati "needs permission", which is checked as a row in the shipped bundle instead. A permission that changes while
// the page is in the background repaints the chip on return to the tab, which is the path the state changes below take.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('./round538-harness.cjs');

const HI_ON = 'पूरा होने पर सूचना: चालू';
const HI_OFF = 'पूरा होने पर सूचना: बंद';
const HI_BLOCKED = 'पूरा होने पर सूचना: अवरुद्ध';
const HI_NEEDS = 'पूरा होने पर सूचना: अनुमति चाहिए';
const GU_BLOCKED = 'પૂરું થાય ત્યારે સૂચના: અવરોધિત';
const GU_NEEDS = 'પૂરું થાય ત્યારે સૂચના: પરવાનગી જોઈએ';

test(async ({ p, boot }) => {
  await p.route('https://vp-downloader.onrender.com/health', (r) => r.fulfill({ status: 200, body: 'ok' }));
  // the browser's answer before the page asks: a person who turned this on elsewhere and restored it here
  await p.addInitScript(() => { function FakeNotification() {} FakeNotification.permission = 'denied'; window.Notification = FakeNotification; });
  await p.evaluate(() => localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'hi', langPick360: true, lowFxHinted: true, dlAlert355: true })));
  await boot();

  const chip = () => p.evaluate(() => {
    const b = document.getElementById('dlQAlertBtn355');
    if (!b) return { missing: true };
    return { text: b.textContent.replace(/^\uD83D\uDD14 /, ''), pressed: b.getAttribute('aria-pressed'), label: b.getAttribute('aria-label') };
  });
  const setPermission = (perm) => p.evaluate((pm) => {
    window.Notification.permission = pm;
    document.dispatchEvent(new Event('visibilitychange'));
  }, perm);

  const denied = await chip();
  assert.equal(denied.missing, undefined, 'the alert chip is on the page: ' + JSON.stringify(denied));
  assert.equal(denied.text, HI_BLOCKED, 'with notifications blocked the chip says so instead of "on": ' + JSON.stringify(denied));
  assert.equal(denied.pressed, 'true', 'and the person\'s choice is still on, so the chip still reads as pressed: ' + JSON.stringify(denied));
  assert.equal(denied.label, HI_BLOCKED, 'the accessible name says the same thing as the visible text: ' + JSON.stringify(denied));

  await setPermission('default');
  await p.waitForTimeout(300);
  const unasked = await chip();
  assert.equal(unasked.text, HI_NEEDS, 'and with permission never granted it asks for it rather than promising: ' + JSON.stringify(unasked));
  assert.equal(unasked.pressed, 'true', 'the choice is still on: ' + JSON.stringify(unasked));

  await setPermission('granted');
  await p.waitForTimeout(300);
  const granted = await chip();
  assert.equal(granted.text, HI_ON, 'granted, the chip says on again: ' + JSON.stringify(granted));

  await p.evaluate(() => document.getElementById('dlQAlertBtn355').click());
  await p.waitForTimeout(300);
  const off = await chip();
  assert.equal(off.text, HI_OFF, 'and turning it off still says off: ' + JSON.stringify(off));
  assert.equal(off.pressed, 'false', 'with the press state off: ' + JSON.stringify(off));

  // the click above left the choice off, so put it back on before the language pass - the permission is granted here
  await p.evaluate(() => document.getElementById('dlQAlertBtn355').click());
  await p.waitForTimeout(300);
  // the app's own language button: Hindi -> Gujarati -> English -> Hindi
  // Round 12907 (w2): the language swap is not instant on a loaded machine - measured at 3.6 s and 5.7 s under a
  // 6x CPU throttle - so this waits for the chip to show the new language instead of sleeping for 700 ms. Waiting on
  // the stored language is not enough: prefs.lang flips on the click and the page repaints seconds later, so a guard
  // that waits for the store still reads the previous language off the screen. Wait for what you assert.
  const nextLang = async () => {
    const before = await p.evaluate(() => document.getElementById('dlQAlertBtn355').textContent);
    await p.evaluate(() => document.getElementById('langBtn').click());
    try {
      await p.waitForFunction((b) => document.getElementById('dlQAlertBtn355').textContent !== b, before, { timeout: 45000 });
    } catch (e) {
      const now = await p.evaluate(() => document.getElementById('dlQAlertBtn355').textContent);
      assert.fail('the chip did not change language within 45 s: it still reads ' + JSON.stringify(now) + ' and read ' + JSON.stringify(before) + ' before the click');
    }
    await p.waitForTimeout(150);
  };
  await setPermission('denied');
  await p.waitForTimeout(300);
  await nextLang();
  const gu = await chip();
  assert.equal(gu.text, GU_BLOCKED, 'the blocked sentence is rendered in Gujarati too, not only carried as a row: ' + JSON.stringify(gu));
  await nextLang();
  const en = await chip();
  assert.equal(en.text, 'Alert when done: blocked', 'and in English, which is the language the dictionary keys are written in: ' + JSON.stringify(en));
  await setPermission('default');
  await p.waitForTimeout(300);
  const enNeeds = await chip();
  assert.equal(enNeeds.text, 'Alert when done: needs permission', 'the second new sentence is rendered in English as well: ' + JSON.stringify(enNeeds));

  const root = path.join(__dirname, '..');
  // Round 13001 (w2): the bundle the page loads, through the reader the app's own tests use.
  const namedScripts = require('./page-source.cjs').namedScripts();
  const named = namedScripts.filter((n) => /^app-1\.[0-9a-f]{10}\.js$/.test(n))[0];
  assert.ok(named, 'the page names an app-1 bundle: ' + JSON.stringify(namedScripts));
  const dict = fs.readFileSync(path.join(root, named), 'utf8');
  assert.notEqual(dict.indexOf(GU_NEEDS), -1, 'the one sentence this guard does not render in Gujarati travels as a row: ' + JSON.stringify(GU_NEEDS));

  console.log('PASS gu=' + JSON.stringify(gu) + ' en=' + JSON.stringify(en) + ' enNeeds=' + JSON.stringify(enNeeds) + ' blocked=' + JSON.stringify(denied) + ' needs=' + JSON.stringify(unasked) + ' on=' + JSON.stringify(granted) + ' off=' + JSON.stringify(off));
}).catch((e) => { console.error(e); process.exitCode = 1; });
