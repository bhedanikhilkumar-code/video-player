// Round 13166 (w15): a library list's cascade restarts without forcing a reflow of the list.
//
// The cascade used to restart by reading ul.offsetHeight - a deliberate synchronous layout of a list that can hold
// fourteen thousand nodes, once per fill, measured at 269 ms of a boot's 1,537 ms of script-forced style recalculation.
// This guard counts every read of a UL's offsetHeight during one fill (must be none) and then proves the animation
// really restarted rather than merely disappearing: the cascade class is on the list and a row's vpCascadeIn
// animation is running and only just begun. A later "simplification" that puts void offsetHeight back fails the count;
// one that drops the restart fails the animation.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');
const mkRows = (n, pre) => Array.from({ length: n }, (_, i) => ({ id: (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11), title: 'Video ' + i + ' about a fairly ordinary subject', ts: Date.now() - i * 60000, t: 0, dur: 600 }));

harness(async ({ p, boot }) => {
  // the counter goes in at navigation start, so it sees the boot's own fills as well as the one this guard drives
  await p.addInitScript(() => {
    window.__w15UlReads = [];
    const d = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight');
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
      configurable: true,
      get() { if (this.tagName === 'UL') window.__w15UlReads.push(this.id || this.className || '(ul)'); return d.get.call(this); }
    });
  });
  await p.evaluate((data) => {
    localStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 200 }));
    localStorage.setItem('vp-library.v1', JSON.stringify(data));
  }, { hist: mkRows(5, 'h'), favs: mkRows(60, 'f'), later: mkRows(5, 'l'), queue: mkRows(3, 'q') });
  await boot();
  const out = await p.evaluate(async () => {
    const ul = document.getElementById('favList');
    if (!ul) return { why: 'no favourites list' };
    if (ul.children.length < 3) return { why: 'the favourites list has ' + ul.children.length + ' rows' };
    await new Promise((r) => setTimeout(r, 1300));           // past the cascade's 900 ms per-list breath
    const chip = document.getElementById('favRevBtn317');
    if (!chip) return { why: 'no reverse-sort chip' };
    const first = ul.children[0];
    const before = first.getAnimations ? first.getAnimations().length : 0;   // the boot's cascade is long finished
    window.__w15UlReads.length = 0;                          // count this fill only
    chip.click();
    await new Promise((r) => setTimeout(r, 150));
    const cls = ul.className;
    const anims = Array.from(ul.children).slice(0, 3).flatMap((row) => (row.getAnimations ? row.getAnimations() : []).map((a) => ({ name: a.animationName || '', t: Math.round(a.currentTime || 0), state: a.playState })));
    await new Promise((r) => setTimeout(r, 900));            // the cascade is .5 s plus up to 45 ms a row
    const settled = getComputedStyle(ul.children[0]).opacity;
    return { reads: window.__w15UlReads.slice(0, 6), readCount: window.__w15UlReads.length, cls, anims, before, settled, rows: ul.children.length };
  });
  assert.ok(!out.why, out.why);
  assert.equal(out.before, 0, 'a cascade animation was still running on a row before the fill, so the restart below proves nothing: ' + out.before);
  assert.equal(out.readCount, 0, 'the fill read the list\'s offsetHeight, which forces a reflow of the whole list: ' + JSON.stringify(out.reads));
  assert.ok(out.cls.indexOf('vp-cascade') >= 0, 'the cascade class is not on the list after a fill: ' + JSON.stringify(out.cls));
  assert.ok(out.anims.length > 0, 'no cascade animation is running on the rows after the fill, so the restart was lost: ' + JSON.stringify(out.anims));
  assert.ok(out.anims.some((a) => a.name === 'vpCascadeIn'), 'the row animation is not the cascade: ' + JSON.stringify(out.anims));
  assert.ok(out.anims.some((a) => a.name === 'vpCascadeIn' && a.t < 400), 'the cascade animation is present but did not restart from the beginning: ' + JSON.stringify(out.anims));
  assert.equal(out.settled, '1', 'the cascade left a row at opacity ' + out.settled + ', so the rows never finished rising: ' + JSON.stringify(out.cls));
  console.log('PASS round13166: a fill of ' + out.rows + ' rows reads offsetHeight on a UL ' + out.readCount + ' times, the cascade restarted (' + JSON.stringify(out.anims[0]) + '), and the rows settled at opacity ' + out.settled);
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
