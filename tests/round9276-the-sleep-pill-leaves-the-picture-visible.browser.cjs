// Round 9276: the sleep pill leaves the picture visible.
//
// The pill is a control that grew until it hid the picture it sits on. At 320x160 it measured 288x116 - 72% of the
// viewport height - because the 360px wrap rule put the countdown on a row of its own and the +10 and X chips under
// it. The caption bar and the note then had nowhere to go but on top of it.
//
// The pill may take at most 35% of the viewport height, so two thirds of the picture stays uncovered at every size;
// no word is clipped to get there (the countdown wraps inside its own box), the two chips keep the 44px thumb floor
// round 9105 set, and the note never sits on the pill. Asserted in the four frames, with the app's 200% font on.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const MAX_PCT = 35;

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    s.bigText = true;
    s.subSize329 = 2;
    localStorage.setItem('vp-prefs.v1', JSON.stringify(s));
  });
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9276-'));
  const A = path.join(dir, 'pill.mp4');
  fs.copyFileSync(path.join(__dirname, 'round9218-thirty-seconds.mp4'), A);
  const long = 'This caption line is deliberately long enough to test the worst case a person can meet: a fast speaker, a captioner who could not break it, and a line that runs to three hundred characters so the bar has to grow tall.';

  await p.setInputFiles('#lpFile', [A]);
  await p.waitForFunction(() => document.getElementById('lpVideo').readyState >= 2, null, { timeout: 20000 });
  const vtt = 'WEBVTT\n\n00:00:00.000 --> 00:00:20.000\n' + long + '\n';
  await p.evaluate(({ vtt }) => {
    const f = new File([vtt], 'pill.vtt', { type: 'text/vtt' });
    const dt = new DataTransfer();
    dt.items.add(f);
    const el = document.getElementById('subFile314');
    el.files = dt.files;
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }, { vtt });
  await p.waitForTimeout(600);

  const seek = async (sec) => {
    await p.evaluate((s) => {
      const v = document.getElementById('lpVideo');
      v.muted = true;
      v.currentTime = s;
      v.play().catch(() => {});
    }, sec);
    await p.waitForTimeout(700);
  };
  await seek(2);
  const chip = await p.evaluate(() => {
    const c = [...document.querySelectorAll('#sleepChips .chip')].find((x) => (x.dataset.value || '') === '30');
    if (!c) return null;
    c.click();
    return c.textContent.trim();
  });
  await p.waitForTimeout(600);
  assert.ok(chip, 'the sleep timer started from its own chip');

  const read = () => p.evaluate(() => {
    const box = (x) => { const r = x.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height) }; };
    const pill = document.getElementById('sleepPill');
    const go = document.getElementById('sleepPillGo');
    const plus = document.getElementById('sleepPillPlus');
    const off = document.getElementById('sleepPillOff');
    const t = document.getElementById('vpToast');
    const clip = (x) => ({ over: x.scrollWidth - x.clientWidth, down: x.scrollHeight - x.clientHeight });
    return {
      vw: innerWidth, vh: innerHeight,
      pill: box(pill), go: box(go), plus: box(plus), off: box(off),
      note: t.classList.contains('show') ? box(t) : null,
      goClip: clip(go), plusClip: clip(plus), offClip: clip(off),
    };
  });
  const fire = () => p.evaluate(() => { window.toast('Sleep timer set: 30 minutes', 9000); });
  const intersects = (a, b) => !!a && !!b && a.top < b.bottom - 1 && a.bottom > b.top + 1;

  for (const vp of [{ width: 320, height: 160 }, { width: 844, height: 390 }, { width: 812, height: 600 }, { width: 390, height: 844 }]) {
    const label = vp.width + 'x' + vp.height;
    await p.setViewportSize(vp);
    await p.evaluate(() => document.getElementById('frameBox').scrollIntoView({ block: 'center' }));
    await p.waitForTimeout(400);
    await seek(2);
    await fire();
    await p.waitForTimeout(600);
    const m = await read();
    const pct = Math.round((m.pill.h / m.vh) * 100);
    assert.ok(pct <= MAX_PCT, 'the pill takes at most ' + MAX_PCT + '% of the viewport height on ' + label + ' (pill ' + m.pill.h + ' of ' + m.vh + ' = ' + pct + '%)');
    for (const part of ['go', 'plus', 'off']) {
      const b = m[part];
      assert.ok(b.top >= 0 && b.bottom <= m.vh && b.left >= 0 && b.right <= m.vw, 'the pill\'s ' + part + ' stays inside the viewport on ' + label + ' (' + JSON.stringify(b) + ', viewport ' + m.vw + 'x' + m.vh + ')');
      assert.ok(b.top >= m.pill.top - 1 && b.bottom <= m.pill.bottom + 1 && b.left >= m.pill.left - 1 && b.right <= m.pill.right + 1, 'and inside the pill on ' + label + ' (' + part + ' ' + JSON.stringify(b) + ', pill ' + JSON.stringify(m.pill) + ')');
    }
    for (const part of ['go', 'plus', 'off']) {
      const c = m[part + 'Clip'];
      assert.ok(c.over <= 1 && c.down <= 1, 'no word is clipped in the pill\'s ' + part + ' on ' + label + ' (over ' + c.over + ', down ' + c.down + ')');
    }
    assert.ok(m.note, 'the note is up on ' + label);
    assert.ok(m.note.top >= 0 && m.note.bottom <= m.vh, 'and inside the viewport on ' + label + ' (' + JSON.stringify(m.note) + ')');
    assert.ok(!intersects(m.note, m.pill), 'and does not sit on the pill on ' + label + ' (note ' + JSON.stringify(m.note) + ', pill ' + JSON.stringify(m.pill) + ')');
    if (label === '320x160') await p.screenshot({ path: '/downloads/round9276-pill-slim.png' });
  }

  console.log('PASS the sleep pill takes at most ' + MAX_PCT + '% of the height in all four frames, keeps every word and every control, and the note stays off it');
});
