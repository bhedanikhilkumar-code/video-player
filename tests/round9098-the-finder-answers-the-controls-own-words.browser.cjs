// GUARD-BUDGET: 240 s
// Round (w6): this guard walks the page three times - boot, a file open, and the transport up - and takes about
// 110 s on a quiet box. The default browser budget is 120 s, so it timed out and read as a red on a busy one.
//
// Round 9098: a guard over the finder's own index. For every row that names a control, the words printed on that
// control must find a row that reaches the same control - the defect rounds 9409 to 9422 fixed one control at a
// time, and the one round 9098 fixed for "Collapse all", whose row carried no searchable words.
//
// Round 9101 grew it from the 8 rows that name an element by id to every row, because a feat row's key already
// carries its target selector ("feat:#laterTxtBtn"). It also settles what a container is: a row whose target is a
// card, a section or a field has no label anyone types - its text is a heading and its aria-label is a description -
// so those are excluded by kind and counted, not guessed at.
//
// Round 9105 added the second pass: the first pass reads a page with no video open, so every control that only exists
// once something is playing is counted as off screen and never walked. The second pass loads a file, opens every
// folded section, and walks again - which is how 52 reachable controls were found that the first pass could not see.
// Six of them were fixed in that round; the rest were listed by key and the count asserted.
//
// Round 9106 finished the list: the four chips outside the editor, the editor's timestamp and seek family, and the six
// selects. A select is the one control whose printed text is not a name: it shows one option at a time, and its
// textContent is every option run together, so the old walk typed "Linear fadeHalf-cosine fade..." and could not be
// satisfied by any row. A select is now walked option by option - each option's words must find a row that reaches
// that select - which is both what a person reads and a stricter assertion than the one it replaces. A select whose
// options are values ("0.5x", "30 fps", "1") is still excluded as a value label, by the same rule as before.
//
// Round 9107 turned the guard round: it walks the page the other way too, and asks whether a control that is on screen
// is reached by a row at all. A row that names nothing and a control no row names are the same invisibility from
// either end - and the first walk could never see the second, because it starts from the index. The palette's own
// filter box and Close button are not page features and are skipped by rule; the three section collapse toggles are
// named below as deliberately unindexed, since they are icon buttons sitting beside their own headings.
//
// Every row the guard does not check is counted by reason and asserted, so coverage cannot shrink quietly:
//   checked      rows whose target is a control (button, link, input, select, textarea, summary) with plain words
//                on it. Rounds 9099, 9100, 9105 and 9106 are what brought this number up by fixing the words on 70.
//   select       rows whose target is a select, walked once per row and counted here; selectOpts counts the options
//                asserted, because one option per select is what a person sees and all of them are what they may type.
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
    'feat:#laterFoldBtn324',        // the fold chip, which appears past 30 saved videos
    'feat:.pl-item',                // a playlist row, which exists once a playlist does
    'feat:#favList .moment-badge',  // the moments mark, which exists once a moment is saved
    'feat:.hist-day-p',             // a day heading in history, once something is watched
    'feat:.hist-day-c',             // the same day heading, copying it
    'feat:.chan-copy',              // a saved channel row, once channels are saved
    // Round 9811 (worker 5): the four toast rows used to be listed here because the note element only existed while a
    // note was showing, so the rows named nothing at boot. Since round 9140 the note region is built at load, empty, so
    // the element is on the page and those rows are no longer missing - they are counted with the other rows whose
    // target is a container with no words on it. Measured: the finder still lists all four ("Toast spring", "Toast timer
    // line", "Glass toasts", "Tap a note to dismiss it"), and none of them appears in this list any more.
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

  // One walker, called once per pass, so the two passes cannot drift apart in how they decide what a control is.
  const out = await p.evaluate(() => {
    window.__walk9098 = function () {
      const i = document.getElementById('vpPalIn');
      i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true }));
      // Round 9114: the browse list shows each category's first forty and a row that reveals the rest, so the walk
      // opens every category first. Otherwise this guard would quietly check forty rows per category and call the
      // catalogue covered.
      for (let guard9114 = 0; guard9114 < 20; guard9114++) {
        const taps = [...document.querySelectorAll('.vp-pal-more-tap9114')];
        if (!taps.length) break;
        // One at a time: a click re-renders, so a node collected in the same tick belongs to the list it replaced.
        taps[0].click();
      }
      const rows = [...document.querySelectorAll('.vp-pal-item')].map((d) => ({ key: d.getAttribute('data-key') || '', label: d.getAttribute('aria-label') || d.textContent.trim() }));
      const CTRL = /^(BUTTON|A|INPUT|SELECT|TEXTAREA|SUMMARY)$/;
      // Round 9112: the list builds only the rows that fit on a phone screen, so "does this control's own words find its
      // row" is a question about the ranking, not about how much of it was drawn. The page exposes the ranked keys for
      // exactly this, and the guard reads those; the rows on screen are a slice of the same list.
      const finds = (key, words) => {
        i.value = words; i.dispatchEvent(new Event('input', { bubbles: true }));
        if (window.__vpPalRank9112) return window.__vpPalRank9112().indexOf(key) >= 0;
        return [...document.querySelectorAll('.vp-pal-item')].some((d) => d.getAttribute('data-key') === key);
      };
      const res = { total: rows.length, byPfx: {}, missing: [], hidden: 0, container: 0, value: 0, nolabel: 0, checked: 0, select: 0, selectOpts: 0, fails: [], selectFails: [] };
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
        // A select prints its options, one at a time. Its options are the words; a select whose options are values
        // (a speed, a size, a count) is a value label and is counted with them, exactly as it was before.
        if (el.tagName === 'SELECT') {
          const opts = [...el.options].map((o) => (o.textContent || '').replace(/\s+/g, ' ').trim()).filter(Boolean);
          if (!opts.length || !opts.every((t) => !/\d/.test(t) && /[A-Za-z]{3}/.test(t))) { res.value++; return; }
          res.select++;
          opts.forEach((t) => {
            res.selectOpts++;
            if (!finds(r.key, t)) res.selectFails.push(r.key + ' :: ' + t);
          });
          return;
        }
        if (!CTRL.test(el.tagName)) { res.container++; return; }
        const t = (el.textContent || '').replace(/\s+/g, ' ').trim();
        const bare = t.replace(/^[^A-Za-z0-9]+/, '').split(' - ')[0].trim();
        if (!bare) { res.nolabel++; return; }
        if (/\d/.test(bare) || /:\s*\S+\s*$/.test(bare) || !/[A-Za-z]{3}/.test(bare)) { res.value++; return; }
        res.checked++;
        if (!finds(r.key, bare)) res.fails.push({ key: r.key, typed: bare, rowLabel: r.label });
      });
      // The same question from the other end: is every control on screen reached by a row, or by a row that reaches a
      // card it sits in? A control the page draws and works, that no row and no row-targeted ancestor reaches, cannot be
      // found by name at all - it is invisible to search and to every category.
      const reached = new Set();
      rows.forEach((r) => {
        const pfx = r.key.indexOf(':') > 0 ? r.key.slice(0, r.key.indexOf(':')) : r.key;
        let sel = null;
        if (pfx === 'act') sel = '#' + r.key.slice(4);
        else if (pfx === 'feat') sel = r.key.slice(5);
        else if (pfx === 'head' || pfx === 'cardtitle') sel = '#' + r.key.slice(r.key.indexOf(':') + 1);
        if (!sel) return;
        try { document.querySelectorAll(sel).forEach((e) => reached.add(e)); } catch (e) {}
      });
      const onScreen = (e) => {
        const rect = e.getBoundingClientRect();
        if (!rect.width || !rect.height) return false;
        // Round (w6): a control parked outside the viewport is not on screen. Measured at 390x844: the two skip
        // links (.skip-link, position:fixed, top:-90px) carry a 190x44 box at y=-90, so a width-and-height test
        // called them on screen and the reachability walk asked who finds "Skip to your videos" by name.
        // Round (w6): a fixed element parked outside the viewport is not on screen. Measured at 390x844: the two
        // skip links (.skip-link, position:fixed, top:-90px) carry a 190x44 box at y=-90, so a width-and-height
        // test called them on screen and the reachability walk asked who finds "Skip to your videos" by name.
        // Only a fixed element is judged this way: the page is taller than the screen and its controls below the
        // fold are on the page a person scrolls to.
        if (getComputedStyle(e).position === 'fixed' && (rect.bottom <= 0 || rect.top >= window.innerHeight)) return false;
        const cs = getComputedStyle(e);
        if (cs.visibility === 'hidden' || cs.display === 'none') return false;
        let op = 1;
        for (let n = e; n && n !== document.body; n = n.parentElement) {
          const co = parseFloat(getComputedStyle(n).opacity);
          if (!isNaN(co)) op *= co;
        }
        return op > 0.05;
      };
      const controls = [...document.querySelectorAll('button,a,input,select,textarea,summary')].filter(onScreen);
      res.controls = controls.length;
      res.unreached = controls.filter((e) => {
        if (e.closest('#vpPal')) return false;          // the finder's own box and Close button are not page features
        // Round (w6): the skip links are excluded by class, not by id, so a third one is covered too.
        if (e.classList && e.classList.contains('skip-link')) return false;
        if (reached.has(e)) return false;
        for (let a = e.parentElement; a; a = a.parentElement) if (reached.has(a)) return false;
        return true;
      }).map((e) => (e.id ? '#' + e.id : '.' + String(e.className || '').split(' ')[0] + ':' + e.tagName));
      return res;
    };
    return window.__walk9098();
  });

  assert.deepEqual(out.fails, [], 'every control the index names answers to the words on it: ' + JSON.stringify(out.fails));
  assert.deepEqual(out.selectFails, [], 'and every option on every select it names answers to its own words: ' + JSON.stringify(out.selectFails));
  assert.equal(out.total, 1877, 'the index is the size this guard was written against (' + out.total + ')');
  assert.deepEqual(out.byPfx, { feat: 1812, cardtitle: 27, sec: 16, head: 14, act: 8 }, 'the kinds of row are the ones written down (' + JSON.stringify(out.byPfx) + ')');
  assert.deepEqual(out.missing.slice().sort(), NOT_AT_BOOT.slice().sort(), 'the only rows naming nothing are the ones listed as not at boot (' + JSON.stringify(out.missing) + ')');
  assert.equal(out.hidden, 1085, 'rows whose control is off screen at boot (' + out.hidden + ')');
  // Round 9811 (worker 5): 257 -> 261, the four toast rows. They are containers now that the note region is built at
  // load, where they used to be missing.
  assert.equal(out.container, 256, 'rows whose target is a card, a section or a field (' + out.container + ')');
  assert.equal(out.value, 258, 'rows whose control prints a value or a symbol (' + out.value + ')');
  assert.equal(out.nolabel, 12, 'rows whose control has no words on it at all, a bare icon (' + out.nolabel + ')');
  assert.equal(out.checked, 198, 'and this many controls are checked (' + out.checked + ')');
  assert.equal(out.select, 0, 'no select is on screen at boot, so no select is walked here (' + out.select + ')');
  // The other direction, named. The three section toggles are icon buttons beside their own headings and the
  // "Collapse or expand all sections" action covers the need, so they are deliberately not indexed; anything else
  // that appears here is a control nobody can find by name.
  const UNINDEXED = ['.sec-toggle:BUTTON', '.sec-toggle:BUTTON', '.sec-toggle:BUTTON'];
  assert.deepEqual(out.unreached.slice().sort(), UNINDEXED.slice().sort(), 'every control on screen is reached by a row, or by a row that reaches the card it sits in (' + JSON.stringify(out.unreached) + ')');
  assert.ok(out.controls > 100, 'the walk found controls on screen to check, not an empty page (' + out.controls + ')');

  // ---- second pass: with a file open, every control the first pass could not see ----
  const fixture = require('./round590-opening.test.cjs');
  await p.keyboard.press('Escape');
  await p.waitForTimeout(250);
  await p.locator('#lpFile').setInputFiles({ name: 'Owned steps.wav', mimeType: 'audio/wav', buffer: fixture() });
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 30000 });
  await p.waitForTimeout(600);
  await p.evaluate(() => {
    document.querySelectorAll('section.sec-collapsed').forEach((x) => x.classList.remove('sec-collapsed'));
    document.querySelectorAll('details').forEach((d) => { if (!d.open) d.open = true; });
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  });
  await p.waitForTimeout(1000);
  await p.keyboard.press('Control+k');
  await p.waitForFunction(() => { const i = document.getElementById('vpPalIn'); return i && i.offsetParent !== null; }, null, { timeout: 10000 });
  const withFile = await p.evaluate(() => window.__walk9098());

  // The rows still to be given their control's words. Round 9106 fixed all but one: #lpCopyBtn belongs to round 549's
  // copy-chip work in the same card, so this lane leaves it alone. The list is asserted in both directions, so it can
  // only shrink on purpose - a key that starts answering fails as a stale entry rather than passing quietly.
  // Round 9812 (worker 5): empty now, and the count is asserted at zero in both directions so a row that stops
  // answering fails here rather than slipping in behind a number. The last one, feat:#lpCopyBtn, was the player card's
  // "Copy list" chip: its row was labelled "Copy your picked local files" with keywords that never carried the words the
  // chip prints, so typing "Copy list" ranked six other rows and never this one. Measured: the ranked keys for
  // "Copy list" were copyQueueBtn, sc32, archCopyBtn394, contCopyBtn, laterCopyBtn, infoCopyBtn. The row carries the
  // chip's own words now and ranks fifth for them.
  const STILL_UNFOUND = [];
  const fails = [...new Set(withFile.fails.map((f) => f.key))].sort();
  assert.deepEqual(fails, STILL_UNFOUND.slice().sort(), 'with a file open, the only controls that do not answer to their words are the ones listed (' + JSON.stringify(fails) + ')');
  assert.deepEqual(withFile.selectFails, [], 'and every option on every select answers to its own words (' + JSON.stringify(withFile.selectFails) + ')');
  // The two directions, named: the deepEqual above already fails when the lists differ, and these say which way.
  STILL_UNFOUND.forEach((k) => assert.ok(fails.indexOf(k) >= 0, 'listed as still unfound, but it now answers to the words on its control - remove it from STILL_UNFOUND: ' + k));
  fails.forEach((k) => assert.ok(STILL_UNFOUND.indexOf(k) >= 0, 'a row that does not answer to the words on its control and is not on the list: ' + k));
  // Round 9811 (worker 5): 319 -> 318, and hidden 567 -> 568 with it. The control that moved is feat:#lpPip, found by
  // walking this same pass at the commit that set 319 (9b9fe6ea) and diffing the checked keys: old 305, new 304, the
  // only one gone being feat:#lpPip. It moved because the chip is hidden when the open file has no picture to float
  // (round 9805, lane 13), and this pass opens an audio file, so the chip has no box. The row still exists and now says
  // which reason it is instead of the generic line - see tests/round9811-the-pip-row-says-which-reason-it-is.browser.cjs.
  assert.equal(withFile.checked, 402, 'with a file open this many controls are checked (' + withFile.checked + ')');
  assert.equal(withFile.select, 19, 'and this many rows reach a select, each walked option by option (' + withFile.select + ')');
  assert.equal(withFile.selectOpts, 144, 'the options asserted across those selects (' + withFile.selectOpts + ')');
  assert.equal(withFile.hidden, 245, 'and this many are still off screen (' + withFile.hidden + '); the one that moved here is feat:#lpPip, whose chip is hidden for an audio-only file');
  // Round 9811 (worker 5): 590 -> 594, the four toast rows, which are containers now that the note region is built at
  // load (round 9140) instead of only while a note shows.
  assert.equal(withFile.container, 781, 'cards and fields (' + withFile.container + ')');
  assert.equal(withFile.value, 316, 'controls printing a value or a symbol (' + withFile.value + ')');
  assert.equal(withFile.nolabel, 47, 'bare icons (' + withFile.nolabel + ')');
  assert.equal(withFile.total, 1883, 'the index with a file open (' + withFile.total + ')');
  assert.deepEqual(withFile.unreached.slice().sort(), UNINDEXED.slice().sort(), 'and with a file open, every control on screen is reached by a row or by a row that reaches its card (' + JSON.stringify(withFile.unreached) + ')');
  // The count is reported, not asserted: how many controls are on screen depends on what the page has drawn by the
  // moment the walk runs, and a number of a moment is exactly what this guard is not allowed to pin.
  assert.ok(withFile.controls > 100, 'with a file open the walk still finds controls to check (' + withFile.controls + ')');

  // ---- third pass: with the transport up ----
  // Round 9120: two states were walked and the page has three. A saved video picked from the finder brings the YouTube
  // transport and its dock up, which is the state a person is in while a video plays; it adds around 200 controls that
  // neither earlier pass could see. The iframe cannot answer without a network, so this is the DOM state and not a real
  // playback handshake - the limit is recorded in docs/agreement-sweeps.md section 13.
  await p.keyboard.press('Escape');
  await p.waitForTimeout(200);
  await p.evaluate(() => localStorage.setItem('vp-library.v1', JSON.stringify({ favs: [{ id: 'dQw4w9WgXcQ', title: 'Rick Astley music' }], later: [], queue: [], hist: [] })));
  await boot();
  await p.waitForTimeout(1200);
  await p.evaluate(() => document.activeElement && document.activeElement.blur());
  await p.keyboard.press('Control+k');
  await p.waitForFunction(() => { const i = document.getElementById('vpPalIn'); return i && i.offsetParent !== null; }, null, { timeout: 10000 });
  await p.evaluate(() => { const i = document.getElementById('vpPalIn'); i.value = 'Rick'; i.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.waitForTimeout(300);
  await p.keyboard.press('Enter');
  await p.waitForTimeout(4000);
  const transport = await p.evaluate(() => ({
    iframe: !!document.querySelector('iframe[src*="youtube"]'),
    player: !!document.getElementById('player'),
    dock: !!document.getElementById('playerDock'),
  }));
  assert.ok(transport.iframe && transport.player, 'the transport really came up, so this pass is a different state (' + JSON.stringify(transport) + ')');
  await p.evaluate(() => {
    document.querySelectorAll('section.sec-collapsed').forEach((x) => x.classList.remove('sec-collapsed'));
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  });
  await p.waitForTimeout(700);
  await p.keyboard.press('Control+k');
  await p.waitForFunction(() => { const i = document.getElementById('vpPalIn'); return i && i.offsetParent !== null; }, null, { timeout: 10000 });

  // The walk itself, in this state: every control on screen is reached by a row or by a row that reaches its card.
  const walkTransport = () => p.evaluate(() => {
    const i = document.getElementById('vpPalIn');
    i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true }));
    for (let k = 0; k < 20; k++) { const t = document.querySelectorAll('.vp-pal-more-tap9114'); if (!t.length) break; t[0].click(); }
    const rows = [...document.querySelectorAll('.vp-pal-item')].map((d) => d.getAttribute('data-key') || '');
    const reached = new Set();
    rows.forEach((key) => {
      const pfx = key.indexOf(':') > 0 ? key.slice(0, key.indexOf(':')) : key;
      let sel = null;
      if (pfx === 'act') sel = '#' + key.slice(4);
      else if (pfx === 'feat') sel = key.slice(5);
      else if (pfx === 'head' || pfx === 'cardtitle') sel = '#' + key.slice(key.indexOf(':') + 1);
      if (!sel) return;
      try { document.querySelectorAll(sel).forEach((e) => reached.add(e)); } catch (e) {}
    });
    const onScreen = (e) => {
      const rect = e.getBoundingClientRect();
      if (!rect.width || !rect.height) return false;
      // Round (w6): the third pass walks with its own copy of the rule, so it takes the same two corrections.
      if (getComputedStyle(e).position === 'fixed' && (rect.bottom <= 0 || rect.top >= window.innerHeight)) return false;
      if (e.classList && e.classList.contains('skip-link')) return false;
      const cs = getComputedStyle(e);
      if (cs.visibility === 'hidden' || cs.display === 'none') return false;
      let op = 1;
      for (let n = e; n && n !== document.body; n = n.parentElement) { const co = parseFloat(getComputedStyle(n).opacity); if (!isNaN(co)) op *= co; }
      return op > 0.05;
    };
    const controls = [...document.querySelectorAll('button,a,input,select,textarea,summary')].filter(onScreen).filter((e) => !e.closest('#vpPal'));
    const unreached = controls.filter((e) => {
      if (reached.has(e)) return false;
      for (let a = e.parentElement; a; a = a.parentElement) if (reached.has(a)) return false;
      return true;
    });
    return { rows: rows.length, controls: controls.length, unreached: unreached.map((e) => (e.id ? '#' + e.id : '.' + String(e.className || '').split(' ')[0] + ':' + e.tagName)) };
  });

  // A negative control in this state: a control no row can reach has to be named, or a collector that cannot see
  // anything would pass this pass as easily as a clean page does.
  await p.evaluate(() => {
    const b = document.createElement('button');
    b.id = 'planted9120'; b.type = 'button'; b.textContent = 'Planted control';
    document.body.appendChild(b);
  });
  const planted = await walkTransport();
  assert.ok(planted.unreached.indexOf('#planted9120') >= 0, 'the walk names a control nothing reaches, so this pass can see one (' + JSON.stringify(planted.unreached) + ')');
  await p.evaluate(() => { const b = document.getElementById('planted9120'); if (b) b.remove(); });

  const withTransport = await walkTransport();
  assert.deepEqual(withTransport.unreached.slice().sort(), UNINDEXED.slice().sort(), 'with the transport up, every control on screen is reached by a row or by a row that reaches its card (' + JSON.stringify(withTransport.unreached) + ')');
  assert.ok(withTransport.controls > 1400, 'and that state is the fuller page, not the boot page again (' + withTransport.controls + ' controls)');

  assert.deepEqual(errors, []);
  console.log('PASS every finder row that names a control answers to the words on that control (' + out.checked + ' checked at boot, ' + withFile.checked + ' with a file open and ' + withFile.selectOpts + ' select options, ' + STILL_UNFOUND.length + ' still to fix), and every control on screen is reached by a row (' + out.controls + ' at boot, ' + withFile.controls + ' with a file open, ' + withTransport.controls + ' with the transport up, ' + UNINDEXED.length + ' named as deliberately unindexed)');
}).catch((e) => { console.error(e); process.exitCode = 1; });
