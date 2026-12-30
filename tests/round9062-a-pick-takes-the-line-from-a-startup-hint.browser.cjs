// Round 9062 (w7): round 8406 tied the finder's reason to a disabled control ("This one needs a saved
// playlist. No saved playlists yet, so make one first.") and the sentence was still never seen. The note
// was raised and then waited in the toast queue behind the Low-end offer, which holds the line for its
// full six to twelve seconds, so the pick that was answered read as silence and the 8406 test failed on
// an empty #vpToast. The queue is where that had to be fixed: the next person to add an explanation will
// not know to pass an option.
//
// A note raised while a pick is being handled now takes the line at once. The note it cut is set aside
// and put back afterwards with its own nodes, so an offer keeps its Turn on chip and that chip still
// works - a node put back without its listeners looks identical and does nothing. The restore fires no
// second note and does not jump a queue, and a note carrying a live Undo is still never cut.
//
// This test meets the state a person actually meets: the offer is on the line when the pick is made.
// Round 9062.
const assert = require('node:assert/strict');

const lineText = () => {
  const t = document.getElementById('vpToast');
  const s = t && t.querySelector('.vp-toast-text3391');
  return s ? s.textContent : (t ? t.textContent : '');
};

require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(() => localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })));
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325);

  // The startup offer has to be up first, or this test proves nothing.
  await p.waitForFunction(() => {
    const t = document.getElementById('vpToast');
    const s = t && t.querySelector('.vp-toast-text3391');
    return !!(s && /Low-end mode/.test(s.textContent));
  }, null, { timeout: 20000 });
  const holding = await p.evaluate(lineText);
  assert.match(holding, /Low-end mode/, 'the offer holds the line when the pick is made (' + holding + ')');

  const row = await p.evaluate(() => {
    const el = document.getElementById('plAddCurBtn');
    if (!el) return null;
    return { disabled: el.disabled === true, vis: el.offsetParent !== null || el.getClientRects().length > 0 };
  });
  assert.ok(row && row.vis && row.disabled, 'the playlist button is on screen and disabled (' + JSON.stringify(row) + ')');

  // Every note raised from here on is recorded, so a restore that fires one twice shows up.
  await p.evaluate(() => {
    window.__raised9062 = [];
    const o = window.toast;
    window.toast = function (m) { window.__raised9062.push(String(m)); return o.apply(this, arguments); };
    window.__cls9062 = document.documentElement.className;
  });

  await p.evaluate(() => window.__vpPalette.open());
  await p.waitForTimeout(200);
  await p.fill('#vpPalIn', 'Add current video to a playlist');
  await p.waitForTimeout(350);
  await p.keyboard.press('Enter');
  await p.waitForTimeout(400);

  const said = await p.evaluate(lineText);
  assert.match(said, /No saved playlists yet/, 'the pick answer is on the line while the offer was up (' + said + ')');
  assert.doesNotMatch(said, /Low-end mode/, 'and it replaced the offer rather than queueing behind it (' + said + ')');

  // The offer was not thrown away: it comes back once the answer has had its time.
  await p.waitForFunction(() => {
    const t = document.getElementById('vpToast');
    const s = t && t.querySelector('.vp-toast-text3391');
    return !!(s && /Low-end mode/.test(s.textContent));
  }, null, { timeout: 15000 });
  const back = await p.evaluate(lineText);
  assert.match(back, /Low-end mode/, 'the offer still gets its turn afterwards (' + back + ')');

  const state = await p.evaluate(() => {
    const t = document.getElementById('vpToast');
    return {
      raised: window.__raised9062.slice(),
      texts: t.querySelectorAll('.vp-toast-text3391').length,
      chip: !!t.querySelector('.vp-offer'),
      cls: document.documentElement.className,
    };
  });
  assert.equal(state.texts, 1, 'the restored note is one note, not two stacked (' + state.texts + ')');
  assert.ok(state.chip, 'the offer came back with its Turn on chip');
  assert.equal(state.raised.length, 1, 'the restore raised no second note (' + JSON.stringify(state.raised) + ')');
  assert.match(state.raised[0], /No saved playlists yet/, 'the one note raised was the pick answer (' + state.raised[0] + ')');

  // The chip has to still do its thing - a node put back without its listeners looks identical.
  await p.click('#vpToast .vp-offer');
  await p.waitForTimeout(700);
  const after = await p.evaluate(() => document.documentElement.className);
  assert.notEqual(after, state.cls, 'the Turn on chip still works after the restore (class went from "' + state.cls + '" to "' + after + '")');

  assert.deepEqual(errors, []);
  console.log('PASS a pick answer takes the line from a startup offer, and the offer comes back with its chip working');
}).catch((e) => { console.error(e); process.exitCode = 1; });
