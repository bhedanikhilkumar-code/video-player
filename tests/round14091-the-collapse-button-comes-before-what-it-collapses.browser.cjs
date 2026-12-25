// Round 14091 (w17): the control that collapses a section comes before the section's content in the tab order.
//
// Each section's toggle is drawn in the header (position:absolute, top 14px, right 14px) but it was appended to the section,
// so it landed AFTER the body: the collapse control was the last tab stop of its own section. In the library that put 430
// controls in front of it and then threw focus 20,623px back up to the header; across the six sections it was most of the
// page's flow tab stops (2.4.3 Focus Order).
//
// The guard reads the DOM order (toggle before body), the tab order (the toggle is the section's first tab stop) and the
// paint (the toggle still sits in the header row), because moving a node can fix one and break another. The mutation puts
// the old order back on one section and the guard has to see it.
const assert = require('node:assert');
const CHECK = () => {
  const sel = 'button, a[href], input:not([type="hidden"]), select, textarea, summary, [tabindex]';
  const tabbable = (el) => el.getClientRects().length && !el.disabled && !el.closest('[inert]') && !(el.getAttribute('tabindex') !== null && Number(el.getAttribute('tabindex')) < 0);
  const rows = [];
  for (const sec of document.querySelectorAll('section')) {
    const toggle = sec.querySelector(':scope > .sec-toggle');
    if (!toggle) continue;
    const kids = [...sec.children];
    const body = kids.find((k) => k.classList && k.classList.contains('sec-body'));
    if (!body) continue;
    const firstTab = [...sec.querySelectorAll(sel)].filter(tabbable)[0];
    const rt = toggle.getBoundingClientRect(), rs = sec.getBoundingClientRect();
    rows.push({ sec: sec.id || String(sec.className).slice(0, 20), toggleIndex: kids.indexOf(toggle), bodyIndex: kids.indexOf(body), firstIsToggle: firstTab === toggle, headerTop: Math.round(rt.top - rs.top), stopsInBody: [...body.querySelectorAll(sel)].filter(tabbable).length });
  }
  return rows;
};
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot(); await p.waitForTimeout(2500); await p.setViewportSize({ width: 1000, height: 900 });
  await p.evaluate(() => { for (const d of document.querySelectorAll('details:not([open])')) { const s = d.querySelector(':scope > summary'); if (s) s.click(); } });
  await p.waitForTimeout(1200);
  const rows = await p.evaluate(CHECK);
  console.log('  ' + rows.length + ' section(s) with a collapse toggle');
  assert.ok(rows.length >= 5, 'expected the app\'s sections, found ' + rows.length);
  const after = rows.filter((r) => r.toggleIndex > r.bodyIndex);
  const notFirst = rows.filter((r) => !r.firstIsToggle);
  const moved = rows.filter((r) => Math.abs(r.headerTop) > 40);
  for (const r of after) console.log('    AFTER BODY ' + r.sec + ': toggle is child #' + r.toggleIndex + ', body #' + r.bodyIndex + ', ' + r.stopsInBody + ' stops in the body before it');
  for (const r of notFirst) console.log('    NOT FIRST ' + r.sec + ': the section\'s first tab stop is not the toggle');
  for (const r of moved) console.log('    MOVED ' + r.sec + ': the toggle is now ' + r.headerTop + 'px from the section top');
  assert.equal(after.length, 0, after.length + ' section(s) put their collapse control after the content it collapses');
  assert.equal(notFirst.length, 0, notFirst.length + ' section(s) do not offer the collapse control first');
  assert.equal(moved.length, 0, moved.length + ' section(s) moved the toggle out of the header row');
  console.log('  every toggle is the section\'s first tab stop and still sits in the header row (' + rows.map((r) => r.sec + ' ' + r.headerTop + 'px').join(', ') + ')');
  const mut = await p.evaluate(() => {
    const sec = [...document.querySelectorAll('section')].find((x) => x.querySelector(':scope > .sec-toggle') && [...x.children].some((k) => k.classList && k.classList.contains('sec-body')));
    const toggle = sec.querySelector(':scope > .sec-toggle');
    sec.appendChild(toggle);
    return { sec: sec.id };
  });
  const afterMut = await p.evaluate(CHECK);
  const hit = afterMut.filter((r) => r.sec === mut.sec && r.toggleIndex > r.bodyIndex);
  assert.equal(hit.length, 1, 'the mutation moved a toggle back after its body and the guard did not see it');
  console.log('  mutation self-check: a toggle moved back after its body in #' + mut.sec + ' -> flagged');
  if (errors.length) console.log('  page errors: ' + JSON.stringify(errors).slice(0, 400));
  assert.deepEqual(errors, []);
  console.log('PASS the collapse control comes before the content it collapses - ' + rows.length + ' sections, all first in the tab order, all still in the header row; mutation flagged');
}).catch((e) => { console.error(e); process.exitCode = 1; });
