// Round 9653 (w2): one select changing re-fitted every select on the page.
//
// The observer was narrowed in round 5540 to fire only when a select's own options changed, but the pass it scheduled
// still measured every select - about a hundred getComputedStyle reads and a hundred min-width writes, each write
// invalidating the layout the next read needs. On a 2,000-cue transcript that pass was the 450-593 ms deferred frame
// that followed applying one line's text; the same edit leaves a 64 ms frame now.
//
// This counts the getComputedStyle calls on select elements while an edit changes the five cue pickers' labels: only
// those five are fitted, and a select that did not change is left alone.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 900 });
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { if (!d.open) d.open = true; }); });
  await p.locator('#trFile261').setInputFiles(path.join(__dirname, 'round9634-cues.vtt'));
  await p.waitForTimeout(2200);

  const count = await p.evaluate(async () => {
    const sel = [...document.querySelectorAll('select')].length;
    let calls = 0;
    const orig = window.getComputedStyle;
    window.getComputedStyle = function (el, ps) { if (el && el.tagName === 'SELECT') calls++; return orig.call(window, el, ps); };
    const b = document.getElementById('edCue262');
    b.value = '3';
    b.dispatchEvent(new Event('change'));
    document.getElementById('edText262').value = 'a changed line';
    document.getElementById('edApply262').click();
    await new Promise((r) => setTimeout(r, 900));
    window.getComputedStyle = orig;
    const fitted = ['edCue262', 'czCue262', 'caOne263', 'caTwo263', 'csLine263'].filter((id) => {
      const el = document.getElementById(id);
      return el && /^\d+px$/.test(el.style.minWidth || '');
    });
    return { selects: sel, calls, fitted };
  });
  assert.ok(count.selects > 50, 'the page has many selects to fit: ' + JSON.stringify(count));
  assert.ok(count.calls < 20, 'only the selects that changed are measured, not all ' + count.selects + ': ' + JSON.stringify(count));
  assert.equal(count.fitted.length, 5, 'and the five pickers are still fitted: ' + JSON.stringify(count.fitted));

  assert.deepEqual(errors, []);
  console.log('PASS one select changing fits that select, not every select on the page');
}).catch((e) => { console.error(e); process.exitCode = 1; });
