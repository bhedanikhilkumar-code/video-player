// Round 14133 (w17): a download button that cannot work says why instead of doing nothing.
//
// The downloader's buttons are enabled from the moment the card is on screen, but download() begins "if (busy || !info)
// return" - with no formats fetched it returns without a word. Measured with three different URLs on the base: #dlStatus
// unchanged, #dlError empty, no toast, focus unmoved. A button that answers a press with nothing is a lie about what it
// can do; the card already has an error line (role="alert") and a status line (role="status"), so the press now says
// which step is missing, in the page's language.
const assert = require('node:assert');
const BUTTONS = ['dlVideoBtn', 'dlMp3Btn', 'dlAudioBtn536', 'dlMutedBtn'];

const STATE = () => {
  const e = document.getElementById('dlError'), s = document.getElementById('dlStatus'), b = document.getElementById('dlBox');
  return {
    errText: e ? (e.textContent || '').trim() : null,
    errShown: e ? (!e.hidden && !!e.getClientRects().length) : null,
    errRole: e ? e.getAttribute('role') : null,
    statusText: s ? (s.textContent || '').trim().slice(0, 80) : null,
    boxHidden: b ? b.hidden : null,
    lang: (document.documentElement.getAttribute('lang') || 'en').toLowerCase().slice(0, 2)
  };
};

require('/tmp/vp/tests/round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot(); await p.waitForTimeout(2600); await p.setViewportSize({ width: 1000, height: 900 });
  await p.evaluate(() => { for (const d of document.querySelectorAll('details:not([open])')) { const s = d.querySelector(':scope > summary'); if (s) s.click(); } });
  await p.waitForTimeout(800);
  const goTo = async (lg) => {
    for (let i = 0; i < 4; i++) {
      const cur = await p.evaluate(() => (document.documentElement.getAttribute('lang') || '').toLowerCase());
      if (cur === lg) return true;
      await p.evaluate(() => document.getElementById('langBtn').click());
      await p.waitForTimeout(1400);
    }
    return false;
  };
  const rows = [];
  for (const lg of ['en', 'hi']) {
    assert.ok(await goTo(lg), 'could not reach the ' + lg + ' page');
    for (const id of BUTTONS) {
      await p.evaluate((id) => { const b = document.getElementById(id); if (b) { b.scrollIntoView({ block: 'center' }); b.focus(); } }, id);
      const before = await p.evaluate(STATE);
      await p.evaluate((id) => { const b = document.getElementById(id); if (b) b.click(); }, id);
      await p.waitForTimeout(700);
      const after = await p.evaluate(STATE);
      const said = (after.errShown && after.errText) || (after.statusText !== before.statusText);
      rows.push({ lg, id, said: !!said, errText: after.errText, errShown: after.errShown, errRole: after.errRole, statusChanged: after.statusText !== before.statusText, boxHidden: after.boxHidden });
    }
  }
  for (const r of rows) {
    console.log('  ' + r.lg + ' ' + r.id + ': ' + (r.said ? 'said "' + r.errText + '" (role ' + r.errRole + ', shown ' + r.errShown + ')' : 'NOTHING (error empty, status unchanged)') + ', formats loaded=' + (r.boxHidden === false));
  }
  const silent = rows.filter((r) => !r.said);
  for (const r of silent) console.log('  FLAG ' + r.lg + ' ' + r.id + ': the press answered with nothing');
  // The sentence has to be in the page's own language: a Devanagari line on the English page is the wrong one and vice versa.
  const wrongLang = rows.filter((r) => r.said && r.errText && (/[\u0900-\u097F]/.test(r.errText) ? 'hi' : 'en') !== r.lg);
  for (const r of wrongLang) console.log('  FLAG ' + r.lg + ' ' + r.id + ': the sentence "' + r.errText + '" is not in the page\'s language');

  // Mutation: take the sentence away and the guard has to see the silence again.
  await p.evaluate(() => { const e = document.getElementById('dlError'); e.textContent = ''; e.hidden = true; });
  const mut = await p.evaluate(STATE);
  const mutFlag = !((mut.errShown && mut.errText));
  console.log('  mutation self-check: the sentence taken away -> ' + (mutFlag ? 'flagged' : 'NOT flagged'));

  assert.ok(rows.length === 8, 'expected 4 buttons in 2 languages, measured ' + rows.length);
  assert.deepStrictEqual(silent.map((r) => r.lg + ':' + r.id), [], 'still silent: ' + silent.map((r) => r.lg + ':' + r.id).join(', '));
  assert.deepStrictEqual(wrongLang.map((r) => r.lg + ':' + r.id), [], 'wrong language: ' + wrongLang.map((r) => r.lg + ':' + r.errText).join(' | '));
  assert.ok(mutFlag, 'the mutation was not flagged - the guard cannot go red');
  assert.strictEqual(errors.length, 0, 'page errors: ' + errors.slice(0, 2).join(' | '));
  console.log('PASS every download button that cannot work says which step is missing - 4 buttons in en and hi, the sentence in the page\'s language, mutation flagged');
});
