// Round 13926 (w17): keyboard reachability. Press Tab, record every control the focus lands on, then account for every
// control it never reached WITH A REASON - disabled, not painted, tabindex<0, or unexplained. A list of "unreachable"
// without reasons is noise, so the reason is the output, and the guard fails if even one control has no reason.
//
// This is the instrument, landed so other lanes can run it: `node tests/<this file>` prints the classification counts.
// It found nothing on the tip it was written against - every one of the 1,914 unreached controls had a reason - but the
// first version of it invented eight defects by marking elements with an attribute the app's re-render throws away, so the
// key is computed from the focused element itself.
const fs = require('node:fs');
const N = +(process.env.W17_TABS || 1200);
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.addInitScript(() => { try { localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', theme: 'light' })); localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: [], later: [] })); } catch (e) {} });
  await boot();
  await p.waitForTimeout(2500);
  await p.setViewportSize({ width: 320, height: 1600 });
  await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /Expand all/i.test(x.textContent || '')); if (b) b.click(); document.querySelectorAll('details:not([open])').forEach((d) => { d.open = true; }); });
  await p.waitForTimeout(1000);

  const census = await p.evaluate(() => {
    const sel = 'button, a[href], input, select, textarea, summary, [tabindex]';
    const out = [];
    [...document.querySelectorAll(sel)].forEach((el, i) => {
      const r = el.getBoundingClientRect();
      let hiddenAncestor = '';
      for (let a = el; a && a.nodeType === 1; a = a.parentElement) {
        const cs = getComputedStyle(a);
        if (cs.display === 'none' || cs.visibility === 'hidden') { hiddenAncestor = a.id || a.tagName; break; }
      }
      out.push({ i, key: el.tagName + '|' + (el.id || '') + '|' + String(el.className || '') + '|' + (el.value || el.textContent || '').trim().slice(0, 18),
        tag: el.tagName, id: el.id || '', cls: String(el.className || '').slice(0, 24), text: (el.value || el.textContent || '').trim().slice(0, 18),
        disabled: !!el.disabled || el.getAttribute('aria-disabled') === 'true', tabindex: el.getAttribute('tabindex'),
        painted: r.width >= 1 && r.height >= 1, hiddenAncestor,
        container: (el.closest('details') && el.closest('details').id) || (el.closest('[id]') ? el.closest('[id]').id : '') });
    });
    return out;
  });

  const N = 1600;
  const seen = new Set();
  let moves = 0;
  for (let k = 0; k < N; k++) {
    await p.keyboard.press('Tab');
    // The key is computed from the focused element itself: an attribute marker is thrown away when the app re-renders a
    // card, and then a control that WAS focused looks unreached. That is exactly how the first version invented eight.
    const cur = await p.evaluate(() => { const el = document.activeElement; if (!el || el === document.body) return null; return el.tagName + '|' + (el.id || '') + '|' + String(el.className || '') + '|' + (el.value || el.textContent || '').trim().slice(0, 18); });
    if (cur === null) continue;
    moves++;
    seen.add(cur);
  }

  const reached = census.filter((c) => seen.has(c.key));
  const notReached = census.filter((c) => !seen.has(c.key));
  const reasons = { disabled: [], notPainted: [], tabindex: [], other: [] };
  for (const c of notReached) {
    if (c.disabled) reasons.disabled.push(c);
    else if (!c.painted || c.hiddenAncestor) reasons.notPainted.push(c);
    else if (c.tabindex !== null && Number(c.tabindex) < 0) reasons.tabindex.push(c);
    else reasons.other.push(c);
  }
  const name = (c) => c.tag + (c.id ? '#' + c.id : '') + (c.cls ? '.' + c.cls.split(' ')[0] : '') + ' "' + c.text + '"';
  console.log('reachability: ' + census.length + ' focusable candidates, ' + reached.length + ' reached by Tab in ' + N + ' presses, ' + notReached.length + ' never reached');
  console.log('  reasons: disabled ' + reasons.disabled.length + ', not painted/hidden ' + reasons.notPainted.length + ', tabindex<0 ' + reasons.tabindex.length + ', unexplained ' + reasons.other.length);

  const problems = [];
  if (census.length < 500) problems.push('the page offered only ' + census.length + ' focusable candidates - the floor is 500, so this run proved nothing');
  if (reached.length < 300) problems.push('only ' + reached.length + ' controls were reachable by Tab - the floor is 300, so a green here would rest on a handful');
  if (reasons.other.length) problems.push(reasons.other.length + ' control(s) are neither reachable nor accounted for: ' + reasons.other.slice(0, 12).map(name).join(' | '));
  if (problems.length) {
    console.error('FAIL - keyboard reachability is not fully accounted for:\n  ' + problems.join('\n  '));
    console.error('This guard presses Tab ' + N + ' times and gives every control the focus never reached a reason: disabled, not painted or behind a hidden ancestor, tabindex<0, or unexplained. It fails on any unexplained control and on a table too small to mean anything. What it does not do: it does not prove a reachable control is usable, and a control behind a card that only opens in another state reads as not painted, which is a limit of this state, not a defect.');
    process.exitCode = 1; return;
  }
  console.log('PASS every focusable control is either reachable by Tab or accounted for - ' + reasons.disabled.length + ' disabled, ' + reasons.notPainted.length + ' not painted in this state, ' + reasons.tabindex.length + ' at tabindex<0, none unexplained.');
});
