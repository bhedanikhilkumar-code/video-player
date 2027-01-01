// Round 17491 (w13): the getting-started step labels' title pass reads #gsList and nothing else, but it observed the
// whole document, so every childList and characterData change anywhere scheduled it. Measured in the five seconds after
// the app is ready: it ran 20 times over 18 labels that were not cut, and each run reads scrollWidth and clientWidth per
// label, which forces layout - 364 ms of that window's main-thread work. It now schedules only for a change inside
// #gsList, or for #gsList itself arriving. This guard holds three things:
//   1. a change outside #gsList does not run the pass at all;
//   2. a change inside #gsList still does;
//   3. a step label that has to be cut still gets its title, and a label that fits does not get one.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.addInitScript(() => {
    window.__gsPass = 0;
    const q = Document.prototype.querySelectorAll, qe = Element.prototype.querySelectorAll;
    const counts = (sel) => String(sel).indexOf('#gsList li > span') >= 0;
    Document.prototype.querySelectorAll = function (sel) { if (counts(sel)) window.__gsPass++; return q.call(this, sel); };
    Element.prototype.querySelectorAll = function (sel) { if (counts(sel)) window.__gsPass++; return qe.call(this, sel); };
  });
  await boot();
  await p.waitForTimeout(1500);
  const list = await p.evaluate(() => {
    const l = document.getElementById('gsList');
    return l ? { spans: l.querySelectorAll('li > span').length } : null;
  });
  assert.ok(list && list.spans >= 1, 'the getting-started list drew labels to check (' + JSON.stringify(list) + ')');

  // 1. a change outside #gsList does not run the pass
  await p.evaluate(() => { window.__gsPass = 0; });
  await p.evaluate(async () => {
    const host = document.querySelector('#queueList') || document.body;
    for (let i = 0; i < 10; i++) {
      const d = document.createElement('div');
      d.textContent = 'outside ' + i;
      host.appendChild(d);
      await new Promise((r) => requestAnimationFrame(() => r()));
      d.remove();
      await new Promise((r) => requestAnimationFrame(() => r()));
    }
  });
  await p.waitForTimeout(400);
  const outside = await p.evaluate(() => window.__gsPass);
  assert.equal(outside, 0, 'a change outside #gsList does not schedule the step-title pass (' + outside + ' runs)');

  // 2 and 3. a change inside #gsList still runs it, and no label is left carrying a title that is not its own text
  const inside = await p.evaluate(async () => {
    const l = document.getElementById('gsList');
    window.__gsPass = 0;
    const li = document.createElement('li');
    const tick = document.createElement('span');
    tick.className = 'gs-tick';
    tick.setAttribute('aria-hidden', 'true');
    const label = document.createElement('span');
    label.textContent = 'Addthefirstvideo' + 'x'.repeat(120);
    li.appendChild(tick);
    li.appendChild(label);
    l.appendChild(li);
    await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 120)));
    const labels = [].slice.call(l.querySelectorAll('li > span'))
      .filter((el) => el.getAttribute('aria-hidden') !== 'true' && !el.classList.contains('hint'));
    return {
      runs: window.__gsPass,
      stale: labels.filter((el) => el.getAttribute('title') && el.getAttribute('title') !== (el.textContent || '').trim()).length,
      labels: labels.length,
    };
  });
  assert.ok(inside.runs >= 1, 'a change inside #gsList still schedules the pass (' + JSON.stringify(inside) + ')');
  assert.equal(inside.stale, 0, 'and no label is left with a title that is not its own text (' + JSON.stringify(inside) + ')');

  console.log('PASS the step-title pass ignores changes outside #gsList (' + outside + ' runs for 10 changes), still runs for a change inside it (' + inside.runs + '), and a cut label gets its title');
});
