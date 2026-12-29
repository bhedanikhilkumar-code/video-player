// Round w27b (lane w27, library search), landed by w13: the offline refusal is the player error slot's own state.
//
// Two measurements on the base (538cccbbe), both from one cause - the offline sentence is written straight into the slot
// instead of being kept as the slot's cause (lastPlayerErr), and the return-online clear then hides the slot by an
// attribute that outlives the line it was set for.
//
// 1. The page switched to Hindi around it and the offline sentence stayed English:
//    offline in English -> "You're offline. Playing videos needs internet - ..." -> tap the language button -> the page
//    is Hindi (documentElement lang="hi") and the player still reads the English sentence. Round 525 fixed exactly this
//    for the embed and slow-load causes; this writer, added later, bypassed it.
// 2. The return online threw away a newer, still-true error: a video that never became ready leaves the watchdog's
//    slow-load line in the slot with its "Try again" chip; go offline and press Load with a link (the offline sentence
//    replaces it); the watchdog then fires for the earlier video and puts the slow-load line back; come back online and
//    the slot went hidden while "Try again" stayed on screen - a button with nothing above it.
//
// The guard drives the app and reads what a person reads: the slot's visible sentence, in the page's own language, and
// whether the sentence above a visible Try again survives the return online.
//
// Shown able to fail: with the offline writer still writing textContent directly, assertion 1 reports the English
// sentence on the Hindi page; with netState keyed on the attribute instead of the slot's cause, assertion 3 reports the
// slow-load line hidden behind a visible Try again.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const OFFLINE_LINE = "You're offline. Playing videos needs internet - everything works again when you're back online.";
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(600);

  const slot = () => p.evaluate(() => {
    const e = document.getElementById('playerError');
    const r = e.getBoundingClientRect();
    const vis = !e.hidden && getComputedStyle(e).display !== 'none' && r.height > 0;
    const retry = document.getElementById('playerRetryBtn');
    return {
      lang: document.documentElement.lang,
      text: (e.textContent || '').replace(/\s+/g, ' ').trim(),
      shown: vis,
      retry: !!(retry && !retry.hidden && retry.getClientRects().length > 0),
      offline: (() => {
        const saying = [];
        document.querySelectorAll('body *').forEach((n) => {
          if (n.children.length) return;
          const t = (n.textContent || '').replace(/\s+/g, ' ').trim();
          if (!/you'?re offline|offline hain|offline chho/i.test(t)) return;
          if (n.hidden || !n.getClientRects().length) return;
          saying.push((n.id || n.className || n.tagName.toLowerCase()) + ' :: ' + t.slice(0, 90));
        });
        return saying;
      })()
    };
  });
  const load = async (id) => {
    await p.evaluate((v) => {
      const i = document.getElementById('linkInput');
      i.value = v;
      i.dispatchEvent(new Event('input', { bubbles: true }));
    }, 'https://youtu.be/' + id);
    await p.click('#loadBtn');
  };
  const ctx = p.context();

  // 1. Offline, the refusal is written - in the page's language of the moment.
  await ctx.setOffline(true);
  await p.waitForTimeout(600);
  await load('abcdefghijk');
  await p.waitForFunction((want) => document.getElementById('playerError').textContent.trim() === want, OFFLINE_LINE, { timeout: 5000 });
  const english = await slot();
  assert.equal(english.shown, true, 'the offline refusal is shown: ' + JSON.stringify(english));
  assert.equal(english.lang, 'en', 'the page is English here: ' + JSON.stringify(english));

  // 2. The page switches to Hindi. The refusal describes this moment, so it must say it in the page's language.
  await p.click('#langBtn');
  await p.waitForFunction(() => document.documentElement.lang === 'hi', null, { timeout: 8000 });
  await p.waitForTimeout(700);
  const hindi = await slot();
  assert.equal(hindi.shown, true, 'the refusal is still shown after the language switch: ' + JSON.stringify(hindi));
  assert.match(hindi.text, /[\u0900-\u097F]/,
    'the offline refusal is in the page\'s language after a switch to Hindi, not the English it was written in: ' + JSON.stringify(hindi));
  assert.notEqual(hindi.text, OFFLINE_LINE, 'the English sentence is not left under a Hindi page: ' + JSON.stringify(hindi));

  // ...and it comes back with the page: two more taps cycle Gujarati then English.
  await p.click('#langBtn');
  await p.waitForFunction(() => document.documentElement.lang === 'gu', null, { timeout: 8000 });
  await p.waitForTimeout(400);
  await p.click('#langBtn');
  await p.waitForFunction(() => document.documentElement.lang === 'en', null, { timeout: 8000 });
  await p.waitForTimeout(600);
  const again = await slot();
  assert.equal(again.text, OFFLINE_LINE, 'back on the English page the refusal reads the English sentence again: ' + JSON.stringify(again));

  // 3. A newer error takes the slot, and the return online must not drop it.
  await ctx.setOffline(false);
  await p.waitForFunction(() => navigator.onLine && document.getElementById('offlineBanner').hidden, null, { timeout: 8000 });
  await load('lmnopqrstuv');
  await p.waitForSelector('#frameBox iframe', { state: 'attached', timeout: 20000 });
  await ctx.setOffline(true);
  await p.waitForTimeout(200);
  await load('zyxwvutsrqp');
  await p.waitForFunction((want) => document.getElementById('playerError').textContent.trim() === want, OFFLINE_LINE, { timeout: 5000 });
  // The watchdog for the video that never became ready now fires and takes the slot with a real Try again.
  await p.waitForFunction(() => /taking too long to load/i.test(document.getElementById('playerError').textContent), null, { timeout: 20000 });
  const slow = await slot();
  assert.equal(slow.shown, true, 'the slow-load line is shown: ' + JSON.stringify(slow));
  assert.equal(slow.retry, true, 'the slow-load line offers Try again: ' + JSON.stringify(slow));
  await ctx.setOffline(false);
  await p.waitForFunction(() => navigator.onLine && document.getElementById('offlineBanner').hidden, null, { timeout: 8000 });
  await p.waitForTimeout(500);
  const back = await slot();
  assert.deepEqual(back.offline, [], 'nothing on the screen claims offline once the connection is back: ' + JSON.stringify(back.offline));
  assert.equal(back.text, slow.text, 'the return online leaves the newer, still-true error in the slot: ' + JSON.stringify(back));
  assert.equal(back.shown, true, 'and it is still shown: ' + JSON.stringify(back));
  assert.equal(back.retry, slow.retry, 'a visible Try again keeps its sentence: ' + JSON.stringify(back));
  console.log('w27b: the offline refusal follows the page language, and the return online drops only its own line');
}).catch((e) => { console.error('GUARD-FAIL', (e && e.message) || e); process.exit(1); });
