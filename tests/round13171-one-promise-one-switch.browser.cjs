// Round 13171 (w19): one promise, one switch - the settings row and the "One tab at a time" card are one preference.
//
// Two controls promised the same thing and only one of them did it: the card (oneTab449, default on) pauses this tab
// through a BroadcastChannel and says "Paused here - a video started in another tab."; the settings checkbox kept its
// own preference (crossPause, default off) with its own localStorage channel and its own sentence. So a person turning
// the checkbox on changed the wording and not the behaviour, and the two switches could disagree - they disagreed at
// boot, before anyone touched anything. This guard holds the whole promise: the two surfaces read the same state, a
// change on either one moves the other, exactly one preference key sits behind them, and when a second tab starts a
// video this one pauses with exactly one sentence. budget 90 s
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, c, boot, origin }) => {
  const A = 'r13171tabsA', B = 'r13171tabsB';
  const stub = () => '<script>var paused=false;window.addEventListener("message",function(e){try{var d=JSON.parse(e.data);'
    + 'if(d&&d.event==="command"&&d.func==="pauseVideo"){paused=true;parent.postMessage(JSON.stringify({event:"onStateChange",info:2}),"*");}}catch(x){}});'
    + 'setInterval(function(){parent.postMessage(JSON.stringify({event:"onReady"}),"*");'
    + 'parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:20,duration:100,playerState:paused?2:1}}),"*");},600);'
    + 'setTimeout(function(){parent.postMessage(JSON.stringify({event:"onStateChange",info:1}),"*");},400);</' + 'script>';
  await c.route('**youtube-nocookie.com/embed/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: stub() }));
  const seed = (page, extra, id) => page.evaluate((x) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify(Object.assign({ lang: 'en', langPick360: true, lowFxHinted: true }, x.extra)));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [{ id: x.id, title: 'Tab video', ts: Date.now() }], hist: [], qcur: null }));
  }, { extra, id });
  const surfaces = (page) => page.evaluate(() => ({
    row: document.getElementById('crossPauseChk') ? document.getElementById('crossPauseChk').checked : null,
    card: (document.getElementById('oneTabBtn450') || {}).textContent,
    prefs: JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'),
  }));
  const play = (page) => page.evaluate(() => { const li = document.querySelector('#laterList li'); (li.querySelector('button.lib-open') || li.querySelector('button')).click(); });
  // Round 15450 (w19): this guard asked for the exact string "⏸ Pause" / "▶ Play" and read the whole page.
  // The button's glyph moved into an SVG child, so its textContent is " Pause" / " Play" depending on which
  // paint path ran - the word still flips, the glyph is an element now. The claim is the state, so the state
  // word is what is compared; the page-wide grep became the two surfaces the sentence is written to.
  const state = (page) => page.evaluate(() => {
    const btn = document.getElementById('playBtn');
    const word = String((btn && btn.textContent) || '').replace(/[^A-Za-z]/g, '');
    const surfaces = ['vpToast', 'queueModeMsg', 'libError', 'libSayNear'].map(function (id) {
      var el = document.getElementById(id);
      return el ? (el.innerText || el.textContent || '') : '';
    }).join('\n');
    return {
      play: word,
      bc: /Paused here - a video started in another tab\./.test(surfaces),
      old: /Paused - another tab started playing\./.test(surfaces),
    };
  });

  await seed(p, {}, A);
  await boot(); await p.waitForTimeout(800);

  // 1. the two surfaces read the same state, before anyone touches them
  const atBoot = await surfaces(p);
  assert.equal(atBoot.card, 'Pause when another tab plays: on', 'the card starts on, as it always has: ' + JSON.stringify(atBoot));
  assert.equal(atBoot.row, true, 'and the settings row reads the same state, because it is the same switch: ' + JSON.stringify(atBoot));

  // 2. the card's switch moves the row
  await p.evaluate(() => document.getElementById('oneTabBtn450').click()); await p.waitForTimeout(400);
  const afterCard = await surfaces(p);
  assert.equal(afterCard.row, false, 'turning the card off turns the row off with it: ' + JSON.stringify(afterCard));
  assert.equal(afterCard.prefs.oneTab449, false, 'and the one preference is what changed: ' + JSON.stringify(afterCard));

  // 3. the row moves the card, and one key sits behind both
  await p.evaluate(() => document.getElementById('crossPauseChk').click()); await p.waitForTimeout(400);
  const afterRow = await surfaces(p);
  assert.equal(afterRow.card, 'Pause when another tab plays: on', 'turning the row on turns the card on with it: ' + JSON.stringify(afterRow));
  assert.equal(afterRow.prefs.oneTab449, true, 'the row writes the same preference: ' + JSON.stringify(afterRow));
  assert.ok(!('crossPause' in afterRow.prefs), 'and there is no second preference key behind the second switch: ' + JSON.stringify(afterRow));

  // 4. a second tab starts a video: this one pauses, and says one sentence
  await play(p); await p.waitForTimeout(2500);
  const before = await state(p);
  assert.equal(before.play, 'Pause', 'this tab is playing before the other one starts: ' + JSON.stringify(before));
  const p2 = await c.newPage(); p2.setDefaultTimeout(8000);
  await p2.goto(origin + '/?cb=538-tests', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await seed(p2, { oneTab449: true }, B);
  await p2.goto(origin + '/?cb=538-tests', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p2.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p2.waitForTimeout(800);
  await play(p2); await p2.waitForTimeout(3500);
  const after = await state(p);
  await p2.close();
  assert.equal(after.play, 'Play', 'a video starting in the other tab pauses this one: ' + JSON.stringify(after));
  assert.ok(after.bc, 'and it says so in the one sentence this promise owns: ' + JSON.stringify(after));
  assert.ok(!after.old, 'and not in the second sentence the duplicate switch used to add: ' + JSON.stringify(after));

  console.log('PASS the settings row and the One tab at a time card are one preference, one key and one sentence, and a video in another tab pauses this one once');
}).catch((e) => { console.error(e); process.exitCode = 1; });
