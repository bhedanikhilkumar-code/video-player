// Round 9098: a guard over the finder's own index. For every row that names a control, the words printed on that
// control must find a row that reaches the same control - the defect rounds 9409 to 9422 fixed one control at a
// time, and the one round 9098 fixed for "Collapse all", whose row carried no searchable words.
//
// Round 9101 grew it from the 8 rows that name an element by id to every row, because a feat row's key already
// carries its target selector ("feat:#laterTxtBtn"). It also settles what a container is: a row whose target is a
// card, a section or a field has no label anyone types - its text is a heading and its aria-label is a description -
// so those are excluded by kind and counted, not guessed at.
//
// Every row the guard does not check is counted by reason and asserted, so coverage cannot shrink quietly:
//   checked      rows whose target is a control (button, link, input, select, textarea, summary) with plain words
//                on it. Rounds 9099 and 9100 are what brought this number up by fixing the words on 37 of them.
//   container    the target is a card, section or field. Its "label" is a heading or an aria description.
//   hidden       the control is on the page but not on screen at boot: a collapsed section, or held back by Simple
//                mode. Its label cannot be read from a page that is not showing it.
//   value        the label carries a value or a symbol ("Dim watched: off", "Speed: 1x", "📥 Archived"): not words
//                a person types as a name.
//   missing      the target is not on the page at boot. Fifteen of these appear only in another state, named below;
//                any other row that names nothing fails the guard, because a row pointing at nothing is the same
//                defect pointing the other way.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  // The rows whose control only exists in a state this boot does not reach. Each one is named, so a new row that
  // names nothing has to be added here on purpose.
  const NOT_AT_BOOT = [
    'act:backTop',                  // an action, not a control: it scrolls the window
    'feat:#laterFoldBtn324',        // the fold chip, which appears past 30 saved videos
    'feat:.pl-item',                // a playlist row, which exists once a playlist does
    'feat:#favList .moment-badge',  // the moments mark, which exists once a moment is saved
    'feat:.hist-day-p',             // a day heading in history, once something is watched
    'feat:.hist-day-c',             // the same day heading, copying it
    'feat:.chan-copy',              // a saved channel row, once channels are saved
    'feat:#vpToast', 'feat:#vpToast', 'feat:#vpToast', 'feat:#vpToast', // four rows point at the toast
    'feat:#vpBootWarn325',          // the startup self-check line, only on a failed check
    'feat:#vpBreak',                // the rest card, only on a break
    'feat:#vpAskBg',                // a dialog surface, only while a dialog is open
    'feat:#vpSubWhy9416',           // a why line, only with its refusal
    'feat:#vpSizeWhy9424',
  ];

  await boot();
  await p.waitForTimeout(1000);
  await p.evaluate(() => document.activeElement && document.activeElement.blur());
  await p.keyboard.press('Control+k');
  await p.waitForFunction(() => { const i = document.getElementById('vpPalIn'); return i && i.offsetParent !== null; }, null, { timeout: 10000 });

  const out = await p.evaluate(() => {
    const i = document.getElementById('vpPalIn');
    i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true }));
    const rows = [...document.querySelectorAll('.vp-pal-item')].map((d) => ({ key: d.getAttribute('data-key') || '', label: d.getAttribute('aria-label') || d.textContent.trim() }));
    const CTRL = /^(BUTTON|A|INPUT|SELECT|TEXTAREA|SUMMARY)$/;
    const res = { total: rows.length, byPfx: {}, missing: [], hidden: 0, container: 0, value: 0, nolabel: 0, checked: 0, fails: [] };
    rows.forEach((r) => {
      const pfx = r.key.indexOf(':') > 0 ? r.key.slice(0, r.key.indexOf(':')) : r.key;
      res.byPfx[pfx] = (res.byPfx[pfx] || 0) + 1;
      let sel = null;
      if (pfx === 'act') sel = '#' + r.key.slice(4);
      else if (pfx === 'feat') sel = r.key.slice(5);
      if (!sel) return;
      let el = null; try { el = document.querySelector(sel); } catch (e) {}
      if (!el) { res.missing.push(r.key); return; }
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) { res.hidden++; return; }
      if (!CTRL.test(el.tagName)) { res.container++; return; }
      const t = (el.textContent || '').replace(/\s+/g, ' ').trim();
      const bare = t.replace(/^[^A-Za-z0-9]+/, '').split(' - ')[0].trim();
      if (!bare) { res.nolabel++; return; }
      if (/\d/.test(bare) || /:\s*\S+\s*$/.test(bare) || !/[A-Za-z]{3}/.test(bare)) { res.value++; return; }
      res.checked++;
      i.value = bare; i.dispatchEvent(new Event('input', { bubbles: true }));
      if (![...document.querySelectorAll('.vp-pal-item')].some((d) => d.getAttribute('data-key') === r.key)) res.fails.push({ key: r.key, typed: bare, rowLabel: r.label });
    });
    return res;
  });

  assert.deepEqual(out.fails, [], 'every control the index names answers to the words on it: ' + JSON.stringify(out.fails));
  assert.equal(out.total, 1870, 'the index is the size this guard was written against (' + out.total + ')');
  assert.deepEqual(out.byPfx, { feat: 1803, cardtitle: 28, sec: 16, head: 15, act: 8 }, 'the kinds of row are the ones written down (' + JSON.stringify(out.byPfx) + ')');
  assert.deepEqual(out.missing.slice().sort(), NOT_AT_BOOT.slice().sort(), 'the only rows naming nothing are the ones listed as not at boot (' + JSON.stringify(out.missing) + ')');
  assert.equal(out.hidden, 1074, 'rows whose control is off screen at boot (' + out.hidden + ')');
  assert.equal(out.container, 257, 'rows whose target is a card, a section or a field (' + out.container + ')');
  assert.equal(out.value, 258, 'rows whose control prints a value or a symbol (' + out.value + ')');
  assert.equal(out.nolabel, 11, 'rows whose control has no words on it at all, a bare icon (' + out.nolabel + ')');
  assert.equal(out.checked, 195, 'and this many controls are checked (' + out.checked + ')');

  assert.deepEqual(errors, []);
  console.log('PASS every finder row that names a control answers to the words on that control (' + out.checked + ' checked, ' + out.container + ' container, ' + out.hidden + ' off screen, ' + out.value + ' value, ' + out.missing.length + ' not at boot)');
}).catch((e) => { console.error(e); process.exitCode = 1; });
