// Round 17551 (w11): the local player's error line follows the page language, without pinning the English sentence.
//
// Round 3451w4 built this guard around two fixed English strings. The player now answers a broken file with a different
// sentence ("This file is not a video or audio file. Choose a media file." instead of "This file could not be played. It
// may be damaged, or in a format this browser cannot open."), so the guard went red on a sentence the product had
// deliberately changed, and it never reached the thing it exists to check. It also clicked #lpJumpBtn, which no longer
// exists - the jump complaint comes from submitting #lpJumpForm.
//
// This guard reads the page's own sentences at run time and holds the behaviour: each line is repainted when the language
// changes, and each one matches the translation of the sentence the page itself chose. A reworded sentence cannot make it
// stale again; a line that stops following the language still fails it.
const fx = require('./vp-fixtures.cjs');
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(800);
  const say = () => p.evaluate(() => {
    const g = (id) => document.getElementById(id);
    return {
      lang: document.documentElement.lang,
      err: g('lpFileErr') ? (g('lpFileErr').textContent || '').trim() : null,
      errHidden: g('lpFileErr') ? g('lpFileErr').hidden : null,
      jump: g('lpJumpMsg') ? (g('lpJumpMsg').textContent || '').trim() : null,
    };
  });
  const T = (k) => p.evaluate((x) => window.T(x), k);
  const switchLang = async () => {
    await p.evaluate(() => document.getElementById('langBtn').click());
    await p.waitForFunction(() => { const b = document.getElementById('langBtn'); return b && b.getAttribute('aria-busy') !== 'true'; }, null, { timeout: 15000 });
    await p.waitForTimeout(250);
  };

  // The error line as the page itself writes it, before anything is switched. That sentence becomes the key the
  // translation is asked for later, so a reworded sentence cannot make this guard stale.
  await p.setInputFiles('#lpFile', fx.broken('broken.mp4'));
  await p.waitForTimeout(2000);
  let s = await say();
  assert.equal(s.errHidden, false, 'the broken file shows the error line');
  assert.ok(s.err && s.err.length > 10, 'the error line says something: ' + JSON.stringify(s.err));
  const ERR_EN = s.err;

  await switchLang();
  s = await say();
  assert.equal(s.lang, 'hi', 'the page switched to Hindi');
  assert.notEqual(s.err, ERR_EN, 'the error line is no longer the English original: ' + JSON.stringify(s.err));
  assert.equal(s.err, await T(ERR_EN), 'the error line follows the page language: ' + JSON.stringify(s.err));

  // The jump complaint has the same job. It is raised by submitting the form, not by a button.
  await p.setInputFiles('#lpFile', fx.clip('long.mp4', 20));
  await p.waitForTimeout(1600);
  const raiseJump = async () => {
    await p.evaluate(() => {
      const j = document.getElementById('lpJump');
      if (j) { j.value = '999:99'; j.dispatchEvent(new Event('input', { bubbles: true })); }
      const f = document.getElementById('lpJumpForm');
      if (f && f.requestSubmit) f.requestSubmit();
    });
    await p.waitForTimeout(900);
  };
  await raiseJump();
  s = await say();
  assert.ok(s.jump && s.jump.length > 10, 'the jump complaint is raised by a jump that cannot land: ' + JSON.stringify(s.jump));
  const JUMP_HI = s.jump;

  await switchLang();   // the button cycles en -> hi -> gu, so this is a second language
  s = await say();
  assert.notEqual(s.lang, 'hi', 'the page moved on to another language');
  assert.notEqual(s.jump, JUMP_HI, 'the jump complaint is repainted for the new language: ' + JSON.stringify(s.jump));
  if (s.lang === 'gu') assert.match(s.jump, /[\u0A80-\u0AFF]{3,}/, 'the jump complaint is written in Gujarati: ' + JSON.stringify(s.jump));

  console.log('PASS the error line and the jump complaint both follow the page language, read from the page itself');
});
