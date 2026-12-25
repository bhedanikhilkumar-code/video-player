// Round 14075 (w17): the chosen accent swatch says which one is in force, to a screen reader as well as to the eye.
//
// The seven swatches in #accentRow were buttons named "App color: default", "App color: blue" ... and the chosen one was
// marked only by a CSS class, so a screen-reader user heard seven buttons and nothing said which colour was in force, and
// choosing another announced nothing. 4.1.2 wants name, role AND value: the state has to be in the accessibility tree.
//
// Two halves, because a class can be right while the state is not, and a state can be right while the click does not move it:
//   - the population half: every control whose class marks it active/selected/current has to expose that state with
//     aria-pressed / aria-checked / aria-selected / aria-current (23 controls carry such a class on this tip; 22 already did);
//   - the behavioural half: clicking a different swatch moves aria-pressed to it and off the previous one;
//   - and a mutation, so a green cannot be empty: a control injected with class "active" and no aria state has to be found.
const assert = require('node:assert');
const STATIC = () => {
  const sel = 'button, a[href], input:not([type="hidden"]), select, textarea, summary, [tabindex]:not([tabindex="-1"]), [role="button"], [role="link"], [role="radio"], [role="tab"], [role="option"]';
  const ARIA = ['aria-pressed', 'aria-checked', 'aria-selected', 'aria-current'];
  const out = [];
  let marked = 0, exposed = 0;
  for (const el of document.querySelectorAll(sel)) {
    if (!el.getClientRects().length || el.disabled || el.closest('[inert]')) continue;
    const cls = String(el.className);
    if (!/(^|[\s-])(active|selected|current|is-on|on)([\s-]|$)/i.test(cls)) continue;
    marked++;
    if (ARIA.some((a) => el.getAttribute(a) !== null)) { exposed++; continue; }
    out.push({ tag: el.tagName, id: el.id || '', cls: cls.slice(0, 30), text: (el.textContent || '').trim().slice(0, 40), label: (el.getAttribute('aria-label') || '').slice(0, 50) });
  }
  return { marked, exposed, out };
};
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot(); await p.waitForTimeout(2500); await p.setViewportSize({ width: 1000, height: 900 });
  await p.evaluate(() => { for (const sec of document.querySelectorAll('section.sec-collapsed')) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); } for (const d of document.querySelectorAll('details:not([open])')) { const s = d.querySelector(':scope > summary'); if (s) s.click(); } });
  await p.waitForTimeout(1200);
  const st = await p.evaluate(STATIC);
  console.log('  population: ' + st.marked + ' controls whose class marks them active/selected, ' + st.exposed + ' expose that state with aria-*, ' + st.out.length + ' carry it only in the class');
  for (const r of st.out) console.log('    FAIL ' + r.tag.toLowerCase() + (r.id ? '#' + r.id : r.cls ? '.' + r.cls : '') + ' "' + r.text + '" aria-label="' + r.label + '"');
  assert.ok(st.marked > 15, 'only ' + st.marked + ' class-marked controls were found - the rule is not reaching the page');
  assert.equal(st.out.length, 0, st.out.length + ' control(s) carry a selected state only in a CSS class');
  // the swatches themselves: seven buttons, exactly one pressed
  const dots = await p.evaluate(() => [...document.querySelectorAll('#accentRow .accent-dot')].map((d) => ({ label: d.getAttribute('aria-label'), pressed: d.getAttribute('aria-pressed'), active: d.classList.contains('active') })));
  assert.ok(dots.length >= 6, 'expected the accent swatch row, found ' + dots.length + ' swatches');
  assert.equal(dots.filter((d) => d.pressed === 'true').length, 1, 'exactly one swatch must be aria-pressed=true, found ' + dots.filter((d) => d.pressed === 'true').length);
  assert.equal(dots.filter((d) => d.pressed === null).length, 0, 'every swatch must carry aria-pressed, ' + dots.filter((d) => d.pressed === null).length + ' do not');
  assert.equal(dots.find((d) => d.active).pressed, 'true', 'the swatch the class marks as chosen must be the pressed one');
  console.log('  swatches: ' + dots.length + ' buttons, one pressed (' + (dots.find((d) => d.pressed === 'true') || {}).label + ')');
  // behavioural: choosing another colour moves the state
  const before = dots.findIndex((d) => d.pressed === 'true');
  const other = before === 0 ? 1 : 0;
  await p.locator('#accentRow .accent-dot').nth(other).click();
  await p.waitForTimeout(400);
  const after = await p.evaluate(() => [...document.querySelectorAll('#accentRow .accent-dot')].map((d) => ({ label: d.getAttribute('aria-label'), pressed: d.getAttribute('aria-pressed'), active: d.classList.contains('active') })));
  assert.equal(after[other].pressed, 'true', 'clicking swatch ' + other + ' must press it, got ' + after[other].pressed);
  assert.equal(after.filter((d) => d.pressed === 'true').length, 1, 'exactly one swatch stays pressed after a change, found ' + after.filter((d) => d.pressed === 'true').length);
  assert.equal(after[before].pressed, 'false', 'the previous swatch must be unpressed, got ' + after[before].pressed);
  assert.equal(after[other].active, true, 'the class and the state must agree');
  console.log('  behavioural: clicked "' + after[other].label + '" -> pressed moves to it, previous is false, class agrees');
  // put the original colour back, so the guard leaves no preference behind
  await p.locator('#accentRow .accent-dot').nth(before).click();
  await p.waitForTimeout(300);
  const back = await p.evaluate(() => [...document.querySelectorAll('#accentRow .accent-dot')].map((d) => d.getAttribute('aria-pressed')));
  assert.equal(back[before], 'true', 'the guard must restore the colour it found');
  // mutation: a class-active control with no aria state has to be found
  await p.evaluate(() => { const b = document.createElement('button'); b.id = 'w17MutSel'; b.className = 'chip active'; b.textContent = 'Shuffle'; document.body.appendChild(b); });
  const mut = await p.evaluate(STATIC);
  assert.ok(mut.out.some((r) => r.id === 'w17MutSel'), 'the mutation added a control marked active with no aria state and the guard did not see it');
  console.log('  mutation self-check: an injected control with class "active" and no aria state -> flagged');
  assert.deepEqual(errors, []);
  console.log('PASS the chosen accent swatch says which one is in force - ' + st.marked + ' class-marked controls, all with an aria state, one swatch pressed, the click moves it and back; mutation flagged');
}).catch((e) => { console.error(e); process.exitCode = 1; });
