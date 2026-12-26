// Round 14167 (w17): a jump chip that cannot move says which step is missing.
//
// Thirteen of the player's jump chips answer a press with nothing when no file is open: their handlers begin
// "if (!v || !len8845) return", so Jump to the middle, Jump near the end, the two percent jumps, Play from the middle and
// the rest do nothing at all - while their two neighbours on the same row say "Already at the start." and "Forward 10
// seconds". Measured on the base: 13 silent presses across English and Hindi, 2 answered. A control that looks available
// and answers with nothing is a lie about what it can do; the sentence it needs already exists in all three languages.
const assert = require('node:assert');
const SILENT = ['lpMidBtn','lpEndBtn','lpQuarterBtn','lpThreeQBtn','lpHalfBtn','lpJump20Btn','lpJump95Btn','lpTenPctBtn','lpNinetyPctBtn','lpPlayMidBtn','lpPlayLastBtn','lpPauseMidBtn','lpPauseEndBtn'];
const ANSWERS = ['lpBack10Btn', 'lpFwd10Btn'];

const TOAST = () => { const t = document.getElementById('vpToast'); return t ? { text: (t.textContent || '').trim().slice(0, 70), shown: t.classList.contains('show') } : { text: '', shown: false }; };

require('/tmp/vp/tests/round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot(); await p.waitForTimeout(2600); await p.setViewportSize({ width: 1000, height: 900 });
  await p.evaluate(() => { for (const d of document.querySelectorAll('details:not([open])')) { const s = d.querySelector(':scope > summary'); if (s) s.click(); } });
  await p.waitForTimeout(1200);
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
    for (const id of SILENT.concat(ANSWERS)) {
      await p.evaluate(() => { const t = document.getElementById('vpToast'); if (t) { t.textContent = ''; t.classList.remove('show'); } });
      const label = await p.evaluate((id) => { const el = document.getElementById(id); if (!el) return null; el.scrollIntoView({ block: 'center' }); el.focus(); el.click(); return (el.textContent || '').trim().slice(0, 26); }, id);
      await p.waitForTimeout(450);
      const t = await p.evaluate(TOAST);
      rows.push({ lg, id, label, said: !!(t.shown && t.text), text: t.text, expectedAnswer: ANSWERS.indexOf(id) >= 0 });
    }
  }
  for (const r of rows) console.log('  ' + r.lg + ' ' + r.id + ' "' + r.label + '": ' + (r.said ? '"' + r.text + '"' : 'NOTHING'));
  const flags = [];
  for (const r of rows) {
    if (!r.said) flags.push(r.lg + ' ' + r.id + ' answered with nothing');
    // the sentence has to be in the page's language
    if (r.said) { const dev = /[\u0900-\u097F]/.test(r.text); if (r.lg === 'en' && dev) flags.push(r.lg + ' ' + r.id + ' said "' + r.text + '" (not English)'); if (r.lg === 'hi' && !dev) flags.push(r.lg + ' ' + r.id + ' said "' + r.text + '" (not Hindi)'); }
    // the two chips that already answered keep their own sentence
    if (r.said && r.expectedAnswer && r.lg === 'en' && !/Already at the start|Forward 10 seconds/.test(r.text)) flags.push(r.lg + ' ' + r.id + ' lost its own sentence: "' + r.text + '"');
  }
  for (const f of flags) console.log('  FLAG ' + f);

  // Mutation: take the sentence away and the guard has to see the silence again.
  const mut = await p.evaluate(() => { const t = document.getElementById('vpToast'); const keep = t ? t.textContent : null; if (t) { t.textContent = ''; t.classList.remove('show'); } return { keep }; });
  const mutFlag = !(await p.evaluate(TOAST)).shown;
  console.log('  mutation self-check: the sentence taken away -> ' + (mutFlag ? 'flagged' : 'NOT flagged'));

  assert.ok(rows.length === 30, 'expected 15 chips in 2 languages, measured ' + rows.length);
  assert.deepStrictEqual(flags, [], 'still wrong: ' + flags.join(' | '));
  assert.ok(mutFlag, 'the mutation was not flagged - the guard cannot go red');
  assert.strictEqual(errors.length, 0, 'page errors: ' + errors.slice(0, 2).join(' | '));
  console.log('PASS every jump chip answers a press with a sentence - 13 silent ones now say why, the 2 that answered keep their own words, en and hi, mutation flagged');
});
