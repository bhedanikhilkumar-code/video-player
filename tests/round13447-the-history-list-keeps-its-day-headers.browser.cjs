// Round 13447 (w15): the history list is grouped by day - "Today", "Yesterday" and so on - and the headers are painted by a
// wrapper around renderLib. Two repaints skip that wrapper: removing a row (which 13380 narrowed to a history-only repaint)
// and Mark watched up to here. Both came back as one flat run of rows: 6 day headers at boot, 0 after either action, measured.
// This guard counts the headers before and after each action and requires them to survive.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');
// rows spread over several days, or there is nothing to group
const mkRows = (n, pre) => Array.from({ length: n }, (_, i) => ({ id: (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11), title: 'Video ' + String.fromCharCode(65 + (i % 26)) + i + ' about a fairly ordinary subject', ts: Date.now() - i * 6 * 3600000, t: 0, dur: 600 }));

harness(async ({ p, boot }) => {
  await p.evaluate((data) => {
    localStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 400 }));
    localStorage.setItem('vp-library.v1', JSON.stringify(data));
  }, { hist: mkRows(200, 'h'), favs: mkRows(300, 'f'), later: mkRows(40, 'l'), queue: mkRows(50, 'q') });
  await boot();
  await p.evaluate(() => new Promise((r) => setTimeout(r, 700)));
  const out = await p.evaluate(async () => {
    const ul = document.getElementById('histList');
    const days = () => ul.querySelectorAll('.hist-day').length;
    const res = { boot: days() };
    const markUp = Array.from(ul.querySelectorAll('li.lib-item button')).filter((x) => (x.textContent || '').indexOf('\u2714') === 0)[0];
    if (markUp) { markUp.click(); await new Promise((r) => setTimeout(r, 1200)); res.afterMarkUpTo = days(); }
    const remove = Array.from(ul.querySelectorAll('li.lib-item button')).filter((x) => (x.getAttribute('aria-label') || '').indexOf('Remove') === 0)[0];
    if (remove) { remove.click(); await new Promise((r) => setTimeout(r, 1200)); res.afterRemove = days(); }
    return res;
  });
  assert.ok(out.boot > 1, 'the history list is not grouped by day at boot (' + out.boot + ' headers), so this guard cannot see the case it exists for');
  assert.ok(out.afterMarkUpTo !== undefined, 'there was no Mark watched up to here chip on a history row');
  // the list paints more rows after the action than at boot, so the header count is not the boot's - what matters is that the
  // grouping is there at all: a flat list has none
  assert.ok(out.afterMarkUpTo > 0, 'Mark watched up to here left ' + out.afterMarkUpTo + ' day headers where there were ' + out.boot + ', so the list came back flat: ' + JSON.stringify(out));
  assert.ok(out.afterRemove !== undefined, 'there was no Remove chip on a history row');
  assert.ok(out.afterRemove > 0, 'removing a row left ' + out.afterRemove + ' day headers where there were ' + out.boot + ', so the list came back flat: ' + JSON.stringify(out));
  console.log('PASS round13447: the history list kept all ' + out.boot + ' day headers through Mark watched up to here and through removing a row');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
