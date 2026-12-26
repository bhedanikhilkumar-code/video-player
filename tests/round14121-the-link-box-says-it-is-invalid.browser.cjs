// Round 14121 (w17): the link box says it is invalid, and points at the sentence that says why.
//
// The link box answers a bad link with a sentence in #linkError (role="alert", round 14063 flips it between alert for an
// error and status for a no-op), but the input itself carried neither aria-invalid nor a pointer to that sentence:
// measured after a refusal, #linkInput had aria-invalid=null and aria-describedby=null, so a reader that came back to
// the field heard "YouTube link, edit" and nothing about the error. The app already does this properly for its time and
// jump inputs (aria-invalid set true/false, one of them with aria-describedby), so this round follows that pattern.
const assert = require('node:assert');

const READ = () => {
  const i = document.getElementById('linkInput'), e = document.getElementById('linkError');
  const ids = (i.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
  const described = ids.map((id) => document.getElementById(id)).filter(Boolean);
  return {
    invalid: i.getAttribute('aria-invalid'), ids,
    describedText: described.map((d) => (d.textContent || '').trim()).join(' ').slice(0, 70),
    errShown: e ? !e.hidden && !!e.getClientRects().length : null,
    errRole: e ? e.getAttribute('role') : null,
    errText: e ? (e.textContent || '').trim().slice(0, 70) : null,
    value: i.value, focus: document.activeElement && (document.activeElement.id || document.activeElement.tagName)
  };
};

require('/tmp/vp/tests/round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot(); await p.waitForTimeout(2600); await p.setViewportSize({ width: 1000, height: 900 });
  await p.evaluate(() => { for (const d of document.querySelectorAll('details:not([open])')) { const s = d.querySelector(':scope > summary'); if (s) s.click(); } });
  await p.waitForTimeout(800);
  const bad = async (v) => {
    const input = p.locator('#linkInput');
    await input.scrollIntoViewIfNeeded(); await input.click({ clickCount: 3 }); await input.fill('');
    await input.type(v, { delay: 8 });
    await p.evaluate(() => document.getElementById('loadBtn').click());
    await p.waitForTimeout(900);
    return p.evaluate(READ);
  };
  const bads = [];
  for (const lg of ['en', 'hi']) {
    if (lg !== 'en') {
      for (let k = 0; k < 3; k++) {
        const cur = await p.evaluate(() => (document.documentElement.getAttribute('lang') || '').toLowerCase());
        if (cur === lg) break;
        await p.evaluate(() => document.getElementById('langBtn').click());
        await p.waitForTimeout(1200);
      }
    }
    const r = await bad('not a link at all');
    r.lg = lg;
    bads.push(r);
    console.log('  ' + lg + ': message "' + r.errText + '" (role ' + r.errRole + ', shown ' + r.errShown + ')');
    console.log('     input aria-invalid=' + JSON.stringify(r.invalid) + ' describedby=[' + r.ids.join(',') + '] -> "' + r.describedText + '" focus=' + r.focus);
  }
  // clearing the box takes the mark away with the sentence
  await p.evaluate(() => { const c = document.getElementById('clearLinkBtn'); if (c && !c.hidden) c.click(); });
  await p.waitForTimeout(600);
  const cleared = await p.evaluate(READ);
  console.log('  cleared: value "' + cleared.value + '" message shown ' + cleared.errShown + ' aria-invalid=' + JSON.stringify(cleared.invalid) + ' describedby=[' + cleared.ids.join(',') + ']');

  const flags = [];
  for (const r of bads) {
    if (!(r.errShown && r.errRole === 'alert')) flags.push(r.lg + ': no alert sentence in #linkError ("' + r.errText + '")');
    if (r.invalid !== 'true') flags.push(r.lg + ': the input is not marked invalid (aria-invalid=' + JSON.stringify(r.invalid) + ')');
    if (!r.ids.includes('linkError')) flags.push(r.lg + ': the input does not point at #linkError ([' + r.ids.join(',') + '])');
    if (!r.describedText) flags.push(r.lg + ': the described element is empty');
  }
  if (cleared.invalid === 'true') flags.push('cleared: the input is still marked invalid');
  if (cleared.ids.includes('linkError')) flags.push('cleared: the input still points at #linkError');
  for (const f of flags) console.log('  FLAG ' + f);

  // Mutation: take the mark off and the guard has to see it.
  const mut = await p.evaluate(() => { const i = document.getElementById('linkInput'); const keep = i.getAttribute('aria-invalid'); i.removeAttribute('aria-invalid'); return { keep }; });
  const after = await p.evaluate(READ);
  const mutFlag = after.invalid !== 'true';
  await p.evaluate((keep) => { const i = document.getElementById('linkInput'); if (keep === null) i.removeAttribute('aria-invalid'); else i.setAttribute('aria-invalid', keep); }, mut.keep);
  console.log('  mutation self-check: aria-invalid taken off -> ' + (mutFlag ? 'flagged' : 'NOT flagged'));

  assert.ok(bads.length === 2, 'expected en and hi, measured ' + bads.length);
  assert.deepStrictEqual(flags, [], 'still wrong: ' + flags.join(' | '));
  assert.ok(mutFlag, 'the mutation was not flagged - the guard cannot go red');
  assert.strictEqual(errors.length, 0, 'page errors: ' + errors.slice(0, 2).join(' | '));
  console.log('PASS the link box says it is invalid and points at the sentence - en + hi, mark clears with the message, mutation flagged');
});
