// GUARD-BUDGET: 120 s - two boots at 320 (larger text off and on) at about 13 s each, twice over for the fine and the
// coarse-pointer pass; 390 is round 3510's width and is not repeated here, so this guard stays inside one slot.
// Round 13620 (worker 8): the car stage's transport strip must stay one row at 320px AND its labels must still grow when
// a person turns larger text on. Round 13435 made the buttons stop shrinking so their labels stay inside them, which was
// right on its own, and that met round 3510's flex-wrap:wrap at 320: five buttons that cannot shrink in a row that may
// wrap dropped the play button onto a second line ("centres [164,164,164,164,252] span 88px"). The first fix that came
// to mind - cap the label with min(1.375rem, 4.4vw) - would have made 3512 pass while giving a person who asked for larger
// text none of it, because vw does not move when the text setting does. So the label is sized by a term that grows with
// the setting and is bounded by the width (min(1.375rem, calc(0.6rem + 2vw))), and this guard pins BOTH facts: the row is
// one row at 320, and the label under larger text is measurably bigger than under normal text, not merely fitting.
const fx = require('./vp-fixtures.cjs');
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, origin }) => {
  const BTNS = '.car-prev, .car-back, .car-play, .car-fwd, .car-next';

  const read = () => p.evaluate((b) => {
    const ov = document.getElementById('vpCar287');
    const els = [...ov.querySelectorAll(b)];
    const rows = els.map((e) => {
      const r = e.getBoundingClientRect();
      const cs = getComputedStyle(e);
      return { cls: (e.className || '').toString().split(' ').filter((c) => c.startsWith('car-')).join('.'),
        text: (e.textContent || '').trim(), left: Math.round(r.left), right: Math.round(r.right),
        top: Math.round(r.top), bottom: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height),
        clipX: e.scrollWidth - e.clientWidth, clipY: e.scrollHeight - e.clientHeight, fs: Math.round(parseFloat(cs.fontSize) * 100) / 100 };
    });
    const label = els.find((e) => e.classList.contains('car-back'));
    const play = els.find((e) => e.classList.contains('car-play'));
    return { rows,
      labelFs: label ? Math.round(parseFloat(getComputedStyle(label).fontSize) * 100) / 100 : null,
      playFs: play ? Math.round(parseFloat(getComputedStyle(play).fontSize) * 100) / 100 : null,
      rootFs: parseFloat(getComputedStyle(document.documentElement).fontSize) };
  }, BTNS);

  const openStage = async (w, h, bigText) => {
    await p.setViewportSize({ width: w, height: h });
    await p.evaluate((b) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, bigText: b }));
    }, bigText);
    await p.goto(origin + '?cb=r13620', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.addStyleTag({ content: 'html{scroll-behavior:auto!important}' });
    await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
    await p.waitForTimeout(1500);
    await p.evaluate(() => { const b = document.getElementById('carBtn287'); b.scrollIntoView({ block: 'center', behavior: 'instant' }); b.focus(); b.click(); });
    await p.waitForTimeout(700);
    return read();
  };

  for (const [w, h] of [[320, 568]]) {
    const off = await openStage(w, h, false);
    const on = await openStage(w, h, true);
    for (const [state, m] of [['normal text', off], ['larger text', on]]) {
      const tag = w + 'x' + h + ' ' + state;
      assert.equal(m.rows.length, 5, tag + ': the strip is missing controls');
      const mids = m.rows.map((r) => Math.round((r.top + r.bottom) / 2));
      const spread = Math.max(...mids) - Math.min(...mids);
      assert.ok(spread <= 2, tag + ': the transport strip wraps - centres ' + JSON.stringify(mids) + ' span ' + spread + 'px');
      for (const r of m.rows) {
        assert.ok(r.w >= 44 && r.h >= 44, tag + ': ' + r.cls + ' is ' + r.w + 'x' + r.h + ', under the 44px tap target');
        assert.ok(r.clipX <= 0 && r.clipY <= 0, tag + ': ' + r.cls + ' clips its glyph by ' + Math.max(r.clipX, r.clipY) + 'px');
        assert.ok(r.left >= 0 && r.right <= w, tag + ': ' + r.cls + ' runs off screen (' + r.left + '-' + r.right + ')');
      }
      for (let i = 0; i < m.rows.length; i++) for (let j = i + 1; j < m.rows.length; j++) {
        const a = m.rows[i], b = m.rows[j];
        const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        const oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        assert.ok(!(ox > 2 && oy > 2), tag + ': ' + a.cls + ' overlaps ' + b.cls + ' by ' + ox + 'x' + oy);
      }
    }
    // the fact that a width cap can quietly eat: the label has to be BIGGER under the larger-text setting, not just fit
    // the setting is a class on <html>, not a bigger root size, so the root size is reported and not asserted: what has to
    // grow is the strip's own text, which is the thing a driver reads
    assert.equal(on.rootFs, off.rootFs, w + 'x' + h + ': this app\'s larger text is a class on <html>, not a bigger root size - if that changed, the premise of these rules moved');
    assert.ok(on.labelFs > off.labelFs * 1.1, w + 'x' + h + ': the strip label does not grow under larger text - ' + off.labelFs + 'px at normal text, ' + on.labelFs + 'px under larger text (it must grow, not merely fit)');
    assert.ok(on.playFs > off.playFs * 1.1, w + 'x' + h + ': the play glyph does not grow under larger text - ' + off.playFs + 'px at normal text, ' + on.playFs + 'px under larger text');
    console.log('PASS ' + w + 'x' + h + ': one row with five controls at both text sizes; label ' + off.labelFs + 'px -> ' + on.labelFs +
      'px, play ' + off.playFs + 'px -> ' + on.playFs + 'px (page text ' + off.rootFs + ' -> ' + on.rootFs + ')');
  }
  console.log('PASS the car transport strip stays one row at 320 with five 44px controls, and its labels grow with larger text (' +
    'measured growth) instead of being capped to fit');
});
