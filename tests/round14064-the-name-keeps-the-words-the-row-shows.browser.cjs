// Round 14064 (w17): every control whose accessible name is set by aria-label or aria-labelledby keeps the words a person
// reads on it, in every language the app ships. WCAG 2.5.3 Label in Name: a voice-control user says what they see, so the
// name has to contain the visible label.
//
// Two toggles did not: #crossPauseChk shows "Pause when another tab plays" and named itself "Pause this tab when another
// tab or the installed app starts a video."; #backNavChk shows "Back button returns to the previous video (with a link
// open)" and named itself "Back goes to the previous video you opened, instead of leaving the app.". Saying the visible
// words matched neither control.
//
// Two instrument faults had to go first, and each reported controls that were fine:
//   - an implicit <label> WRAPS its control, so the label's textContent contains the control's own text (a select's whole
//     option list, a checkbox's own words): the label's text is read with the control taken out of it, otherwise 42
//     controls read as mismatched;
//   - a select's option list and an input's value are not the control's visible label, so a control with no <label> is
//     out of scope rather than compared against its options: that kept 8 more.
// The rule is the accessible-name order: aria-labelledby > aria-label > label/alt > text content > title. Only the first
// two override visible text, so only they can break this rule; a title loses to the text content and is not a violation.
const assert = require('node:assert');
const CHECK = () => {
  const norm = (s) => (s || '').replace(/\s+/g, ' ').trim().toLowerCase();
  const strip = (s) => norm(s).replace(/[^\p{L}\p{N} ]+/gu, ' ').replace(/\s+/g, ' ').trim();
  const ownText = (el) => { const c = el.cloneNode(true); for (const n of c.querySelectorAll('[aria-hidden="true"],script,style')) n.remove(); return norm(c.textContent); };
  const visibleLabel = (el) => {
    if (el.labels && el.labels.length) {
      const parts = [];
      for (const l of el.labels) {
        if (!l.getClientRects().length) continue;
        const c = l.cloneNode(true);
        for (const inner of c.querySelectorAll('input,select,textarea,button,script,style,[aria-hidden="true"]')) inner.remove();
        if (norm(c.textContent)) parts.push(c.textContent);
      }
      if (norm(parts.join(' '))) return { vis: norm(parts.join(' ')), from: 'label' };
    }
    if (el.tagName === 'SELECT' || el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') return null;
    const t = ownText(el);
    if (t) return { vis: t, from: 'text' };
    return null;
  };
  const sel = 'button, a[href], input:not([type="hidden"]), select, textarea, summary, [tabindex]:not([tabindex="-1"]), [role="button"], [role="link"], [role="checkbox"], [role="tab"], [role="switch"]';
  const out = [], counted = { total: 0, overridden: 0 };
  for (const el of document.querySelectorAll(sel)) {
    if (!el.getClientRects().length) continue;
    if (el.closest('[aria-hidden="true"]') || el.closest('[inert]')) continue;
    counted.total++;
    let nm = null;
    const lb = el.getAttribute('aria-labelledby');
    if (lb) { const t = lb.split(/\s+/).map((id) => document.getElementById(id)).filter(Boolean).map((n) => n.textContent).join(' '); if (norm(t)) nm = { name: norm(t), src: 'aria-labelledby' }; }
    if (!nm) { const al = el.getAttribute('aria-label'); if (al && norm(al)) nm = { name: norm(al), src: 'aria-label' }; }
    if (!nm) continue;
    counted.overridden++;
    const vis = visibleLabel(el);
    if (!vis) continue;
    if (strip(nm.name).includes(strip(vis.vis))) continue;
    out.push({ tag: el.tagName, id: el.id || '', cls: String(el.className).slice(0, 26), src: nm.src, name: nm.name.slice(0, 110), vis: vis.vis.slice(0, 110) });
  }
  return { out, counted, lang: document.documentElement.lang };
};
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot(); await p.waitForTimeout(2500); await p.setViewportSize({ width: 1000, height: 900 });
  await p.evaluate(() => { for (const sec of document.querySelectorAll('section.sec-collapsed')) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); } for (const d of document.querySelectorAll('details:not([open])')) { const s = d.querySelector(':scope > summary'); if (s) s.click(); } });
  await p.waitForTimeout(1200);
  const seen = {};
  for (const lang of ['en', 'hi']) {
    if (lang !== 'en') { await p.locator('#langBtn').click(); await p.waitForFunction((l) => document.documentElement.lang === l, lang, { timeout: 30000 }); await p.waitForTimeout(800); }
    /* Round 17518 (w13): the app folds names on its own 250 ms flush, and this guard measured 800 ms after the language
       switch - close enough that a loaded box caught the page mid-pass and reported controls that were about to be fixed.
       It waits for the count to stop moving instead: the same answer twice, 200 ms apart, or six seconds. */
    let res = await p.evaluate(CHECK);
    for (let i = 0; i < 30; i++) {
      await p.waitForTimeout(200);
      const next = await p.evaluate(CHECK);
      if (next.out.length === res.out.length) { res = next; break; }
      res = next;
    }
    assert.equal(res.lang, lang, 'the language the guard measures must be the one the app painted');
    seen[lang] = res;
    console.log('  ' + lang + ': ' + res.counted.total + ' controls with a box and not hidden from the tree, ' + res.counted.overridden + ' named by aria-label/labelledby, ' + res.out.length + ' whose name does not contain the visible text');
    for (const r of res.out.slice(0, 10)) console.log('    FAIL ' + r.tag.toLowerCase() + (r.id ? '#' + r.id : r.cls ? '.' + r.cls : '') + ' [' + r.src + '] vis="' + r.vis + '" name="' + r.name + '"');
    assert.equal(res.out.length, 0, lang + ' has ' + res.out.length + ' control(s) whose accessible name does not contain the visible label');
    assert.ok(res.counted.total > 1000, lang + ' measured only ' + res.counted.total + ' controls - the population did not open');
    assert.ok(res.counted.overridden > 200, lang + ' found only ' + res.counted.overridden + ' overridden names - the rule is not reaching the page');
  }
  // mutation self-check: a control whose name drops the visible words has to come out, or a green here is empty
  /* Round 17518 (w13): this self-check was racing the app. The control it injects is folded by the Label-in-Name pass
     (round 336 fix 4) on the next flush - measured: flagged immediately after the injection, and 900 ms later its name
     read "Save changes - Store the draft", which is not a violation any more - so the check ran after the app had fixed
     the thing it planted and reported "the guard did not see it" on a page where the guard was working. The control is
     checked in the same turn it is added now, and the app folding it afterwards is asserted too, because that is the
     behaviour the pass exists for. */
  const mut = await p.evaluate((checkSrc) => {
    const CHECK = eval('(' + checkSrc + ')');
    const b = document.createElement('button');
    b.id = 'w17MutLabel';
    b.textContent = 'Save changes';
    b.setAttribute('aria-label', 'Store the draft');
    document.body.appendChild(b);
    const hit = CHECK().out.filter((r) => r.id === 'w17MutLabel');
    return { hit: hit.length, src: hit.length ? hit[0].src : null, label: b.getAttribute('aria-label') };
  }, CHECK.toString());
  assert.equal(mut.hit, 1, 'a control whose name drops its visible words is flagged in the turn it is added (' + JSON.stringify(mut) + ')');
  const folded = await p.waitForFunction(() => {
    const b = document.getElementById('w17MutLabel');
    return !!b && /^save changes/i.test(b.getAttribute('aria-label') || '');
  }, null, { timeout: 5000 }).then(() => true).catch(() => false);
  assert.equal(folded, true, 'and the app folds the visible words into that name on its next pass');
  const after = await p.evaluate(CHECK);
  assert.equal(after.out.filter((r) => r.id === 'w17MutLabel').length, 0, 'so it is not a violation once the app has folded it');
  console.log('  mutation self-check: an injected control showing "Save changes" named "Store the draft" -> flagged (' + mut.src + ') in the turn it was added, and folded by the app afterwards');
  assert.deepEqual(errors, []);
  console.log('PASS every aria-label/labelledby name contains the visible label in en and hi - ' + seen.en.counted.total + ' controls measured in each, ' + seen.en.counted.overridden + '/' + seen.hi.counted.overridden + ' overridden names, 0 mismatched; mutation flagged');
}).catch((e) => { console.error(e); process.exitCode = 1; });
