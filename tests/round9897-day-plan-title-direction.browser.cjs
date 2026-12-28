// Round 9897 (worker 17): the day plan's title held a name and nothing else, and it was still an LTR paragraph.
//
// Round 9212 set the rule for names: dir="auto" goes on the element that holds only the name, never on a container
// that mixes a label with the name. #dpTitle is such an element - it carries the video's name and nothing else - and it
// had no dir, so a Hebrew or Arabic title laid out as a left-to-right paragraph: left-aligned in its card and with any
// trailing neutral character on the wrong side. The sweep that found it seeded one Hebrew title into every list and
// read every element whose text was that name: seven elements computed ltr, five of them had dir="auto" already.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const NAME = 'שיר ארוך בעברית';
  await p.evaluate((NAME) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'hi', langPick360: true, lowFxHinted: true }));
    const row = (id) => ({ id, title: NAME });
    localStorage.setItem('vp-library.v1', JSON.stringify({
      hist: [row('dQw4w9WgXcQ')], favs: [row('dQw4w9WgXcA')], queue: [row('dQw4w9WgXcB')], later: [row('dQw4w9WgXcC')]
    }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: NAME, ids: ['dQw4w9WgXcD'] }]));
  }, NAME);
  await boot();
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { if (!d.open) d.open = true; }); });
  await p.waitForTimeout(800);

  const st = await p.evaluate((NAME) => {
    const el = document.getElementById('dpTitle');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return {
      text: el.textContent.trim(), visible: !!(r.width && r.height),
      dir: el.getAttribute('dir'), direction: getComputedStyle(el).direction,
      holdsOnlyTheName: el.textContent.trim() === NAME
    };
  }, NAME);
  assert.ok(st, 'the day plan card is on the page');
  assert.ok(st.visible, 'its title is on screen');
  assert.ok(st.holdsOnlyTheName, 'the title holds the name and nothing else: ' + st.text);
  assert.equal(st.direction, 'rtl', 'a Hebrew name in a name-only element lays out right to left (dir=' + st.dir + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the day plan title lays a right-to-left name out right to left');
}).catch((e) => { console.error(e); process.exitCode = 1; });
