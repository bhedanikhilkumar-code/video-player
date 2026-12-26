// Round 9355: "every control works with a keyboard and a screen reader" - the checkable half of it.
//
// The sentence is a promise nobody can audit as written, so this checks what a person can act on: every control on the
// page has a name a screen reader can announce, Tab walks the page without ever dropping focus, and the one roving-
// tabindex widget (the calendar) is a single Tab stop whose day can take focus.
//
// Two things this test has to do, both learned the hard way while writing it: open every folded card first, because a
// closed <details> keeps its controls out of reach until it is opened, and read a control's name from its <label for>
// as well as from its own text - the first pass of this audit called eleven labelled selects and textareas unnamed
// because it only looked for labels on inputs.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  const res = await p.evaluate(() => {
    [...document.querySelectorAll('details')].forEach((d) => { d.open = true; });
    const sel = 'button, input, select, textarea, a[href], summary';
    const visible = [...document.querySelectorAll(sel)].filter((e) => {
      const cs = getComputedStyle(e);
      if (cs.display === 'none' || cs.visibility === 'hidden') return false;
      if (e.closest('[hidden]')) return false;
      if (e.closest('[aria-hidden="true"]')) return false;
      const r = e.getBoundingClientRect();
      return r.width > 0 || r.height > 0;
    });
    const name = (e) => {
      const a = e.getAttribute('aria-label'); if (a && a.trim()) return a.trim();
      const lb = e.getAttribute('aria-labelledby');
      if (lb) { const t = lb.split(/\s+/).map((i) => (document.getElementById(i) || {}).textContent || '').join(' ').trim(); if (t) return t; }
      if (e.id) { const l = document.querySelector('label[for="' + e.id + '"]'); if (l && l.textContent.trim()) return l.textContent.trim(); }
      const wrap = e.closest('label'); if (wrap && wrap.textContent.trim()) return wrap.textContent.trim();
      const t = (e.textContent || '').replace(/\s+/g, ' ').trim(); if (t) return t;
      if (e.placeholder) return 'placeholder:' + e.placeholder;
      if (e.title) return e.title;
      return '';
    };
    const unnamed = visible.filter((e) => !name(e)).map((e) => (e.id || e.tagName.toLowerCase()) + '<' + (e.type || '') + '>');
    const days = [...document.querySelectorAll('.ac-d')];
    const day = days.find((x) => x.tabIndex >= 0) || null;
    let dayFocus = null;
    if (day) { day.scrollIntoView({ block: 'center' }); day.focus(); dayFocus = document.activeElement === day; }
    return {
      visible: visible.length,
      unnamed,
      dayTotal: days.length,
      dayTabStops: days.filter((d) => d.tabIndex >= 0).length,
      dayFocus,
    };
  });

  assert.deepEqual(res.unnamed, [], 'every visible control has a name a screen reader can announce (' + res.unnamed.length + ' without)');
  assert.equal(res.dayTabStops, 1, 'the calendar is one Tab stop (' + res.dayTabStops + ' of ' + res.dayTotal + ' days in the Tab order)');
  assert.equal(res.dayFocus, true, 'and its day can take focus');

  // Tab from the top: every press has to land on something. A press that leaves focus on the body is a trap.
  await p.evaluate(() => { document.body.focus(); });
  const walk = [];
  for (let i = 0; i < 60; i++) {
    await p.keyboard.press('Tab');
    walk.push(await p.evaluate(() => (document.activeElement && document.activeElement !== document.body)
      ? (document.activeElement.id || document.activeElement.tagName) : null));
  }
  const stuck = walk.filter((x) => x === null).length;
  assert.equal(stuck, 0, 'Tab lands on a control every time (' + stuck + ' presses left focus on the body)');

  console.log('Round 9355: ' + res.visible + ' visible controls, 0 without a name; ' + walk.length + ' Tab presses all landed on controls; the calendar is 1 Tab stop over ' + res.dayTotal + ' days and its day takes focus');
  process.exit(0);
});
