// Round 14153 (w17): the section strip says where you are, and at the top it says the first section.
//
// The strip's own paint picks the current chip as nav.querySelector('.feat.active') || (scrollY < 100 ? first chip : null),
// so the top of the page has a fallback - but a chip a reader once clicked keeps its .active class, and .active wins over
// that fallback. Measured on the base: click Speed, scroll back to the top, and four seconds later the strip still says
// Speed(location) at y=0 while the reader is at the top of the page (WCAG 4.1.2: a state that is not the state).
const assert = require('node:assert');

const STRIP = () => {
  const chips = [].slice.call(document.querySelectorAll('a.feat'));
  const cur = chips.filter((a) => a.getAttribute('aria-current'));
  return {
    y: Math.round(window.scrollY),
    count: chips.length,
    current: cur.map((a) => (a.textContent || '').trim()),
    marks: chips.filter((a) => a.hasAttribute('aria-current')).length,
    active: chips.filter((a) => a.classList.contains('active')).map((a) => (a.textContent || '').trim()),
    first: chips.length ? (chips[0].textContent || '').trim() : null
  };
};

require('/tmp/vp/tests/round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot(); await p.waitForTimeout(2600); await p.setViewportSize({ width: 1000, height: 900 });
  const flags = [];
  const load = await p.evaluate(STRIP);
  console.log('  load: ' + JSON.stringify(load));
  if (load.current.length !== 1 || load.current[0] !== load.first) flags.push('at load the strip says ' + JSON.stringify(load.current) + ', not the first chip');

  // A chip that is clicked is the current one.
  await p.evaluate(() => { const a = [].slice.call(document.querySelectorAll('a.feat')).find((x) => (x.textContent || '').trim() === 'Speed'); if (a) a.click(); });
  await p.waitForTimeout(1400);
  const clicked = await p.evaluate(STRIP);
  console.log('  after clicking Speed: ' + JSON.stringify(clicked));
  if (clicked.current.length !== 1 || clicked.current[0] !== 'Speed') flags.push('after clicking Speed the strip says ' + JSON.stringify(clicked.current));

  // Back at the top, the strip has to say the first section again - and only that one.
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(2000);
  const top = await p.evaluate(STRIP);
  console.log('  back at the top: ' + JSON.stringify(top));
  if (top.y !== 0) flags.push('the page did not reach the top (y=' + top.y + ')');
  if (top.current.length !== 1) flags.push('at the top ' + top.marks + ' chip(s) carry aria-current: ' + JSON.stringify(top.current));
  if (top.current[0] !== top.first) flags.push('at the top the strip says ' + JSON.stringify(top.current) + ' instead of the first chip "' + top.first + '"');

  // Still true after the page has had time to settle, and with the strip scrolled to its own start.
  await p.waitForTimeout(2500);
  const settled = await p.evaluate(STRIP);
  console.log('  settled: ' + JSON.stringify(settled));
  if (settled.current[0] !== settled.first || settled.marks !== 1) flags.push('the stale mark came back: ' + JSON.stringify(settled.current));

  for (const f of flags) console.log('  FLAG ' + f);

  // Mutation: put the old state back - the clicked chip .active again - and the guard has to see it.
  const mut = await p.evaluate(() => {
    const chips = [].slice.call(document.querySelectorAll('a.feat'));
    const speed = chips.find((x) => (x.textContent || '').trim() === 'Speed');
    speed.classList.add('active');
    chips.forEach((a) => { if (a !== speed) a.removeAttribute('aria-current'); });
    speed.setAttribute('aria-current', 'location');
    return { marked: speed.getAttribute('aria-current') };
  });
  const afterMut = await p.evaluate(STRIP);
  const mutFlag = !(afterMut.current.length === 1 && afterMut.current[0] === afterMut.first);
  await p.evaluate(() => { const a = [].slice.call(document.querySelectorAll('a.feat')).find((x) => (x.textContent || '').trim() === 'Speed'); if (a) a.classList.remove('active'); });
  console.log('  mutation self-check: Speed marked active at the top -> ' + (mutFlag ? 'flagged (' + JSON.stringify(afterMut.current) + ')' : 'NOT flagged'));

  assert.ok(load.count >= 5, 'expected the strip chips, found ' + load.count);
  assert.deepStrictEqual(flags, [], 'still wrong: ' + flags.join(' | '));
  assert.ok(mutFlag, 'the mutation was not flagged - the guard cannot go red');
  assert.strictEqual(errors.length, 0, 'page errors: ' + errors.slice(0, 2).join(' | '));
  console.log('PASS the section strip marks the chip you clicked and the first chip at the top - ' + load.count + ' chips, one mark at a time, mutation flagged');
});
