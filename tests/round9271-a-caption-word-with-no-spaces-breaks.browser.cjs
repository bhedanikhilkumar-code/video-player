// Round 9271: a caption word with no spaces in it wraps instead of running off the picture.
//
// The bar wraps at its spaces, so one very long unbroken word - a URL read out loud, a long name, a captioner's
// mistake - was drawn at its full width. Measured at Large with Bigger text on, a 110-character word was 1378px
// wide inside a 695px bar: more than half of it painted outside the bar and outside the picture. The screenshot
// showed the word cut off at the frame's right edge and continuing past it.
//
// The fix is overflow-wrap:anywhere, which lets a word break when it has nowhere else to go and changes nothing
// for text that already wraps at its spaces. Both are asserted: the unbroken word stays inside the bar, and a
// line of mixed scripts - Devanagari and Gujarati next to Latin - still wraps at its spaces without overflowing.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    s.bigText = true;
    s.subSize329 = 2;
    localStorage.setItem('vp-prefs.v1', JSON.stringify(s));
  });
  await boot();

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9271-'));
  const A = path.join(dir, 'word.mp4');
  fs.copyFileSync(path.join(__dirname, 'round9218-thirty-seconds.mp4'), A);
  await p.setInputFiles('#lpFile', [A]);
  await p.waitForFunction(() => document.getElementById('lpVideo').readyState >= 2, null, { timeout: 20000 });
  await p.evaluate(() => document.getElementById('frameBox').scrollIntoView({ block: 'center' }));
  await p.waitForTimeout(400);

  const show = async (text) => {
    await p.evaluate((t) => {
      const ov = document.getElementById('subOv314');
      ov.hidden = false;
      ov.textContent = t;
    }, text);
    await p.waitForTimeout(300);
    return p.evaluate(() => {
      const ov = document.getElementById('subOv314');
      const fb = document.getElementById('frameBox');
      const r = ov.getBoundingClientRect();
      const fr = fb.getBoundingClientRect();
      const cs = getComputedStyle(ov);
      return {
        fs: cs.fontSize,
        w: Math.round(r.width),
        pct: Math.round(100 * r.width / fr.width),
        scrollW: ov.scrollWidth,
        clientW: ov.clientWidth,
        overflows: ov.scrollWidth > ov.clientWidth + 1,
        h: Math.round(r.height),
        pctH: Math.round(100 * r.height / fr.height),
        lines: Math.round(r.height / parseFloat(cs.lineHeight)),
        inside: r.top >= fr.top - 1 && r.bottom <= fr.bottom + 1 && r.left >= fr.left - 1 && r.right <= fr.right + 1,
      };
    });
  };
  const shot = async (name) => {
    const clip = await p.evaluate(() => {
      const r = document.getElementById('frameBox').getBoundingClientRect();
      return { x: r.left, y: r.top, width: r.width, height: r.height };
    });
    await p.screenshot({ path: '/downloads/' + name, clip });
  };

  // 1. the defect: one word with nowhere to break must stay inside the bar.
  const word = 'Supercalifragilisticexpialidociousandthensomeunbrokenwordthatneverendsatallreallyneverends';
  const unbroken = await show(word);
  assert.equal(unbroken.fs, '32.5px', 'large text with Bigger text on (' + unbroken.fs + ')');
  assert.ok(!unbroken.overflows, 'an unbroken word stays inside the bar (text ' + unbroken.scrollW + 'px in a ' + unbroken.clientW + 'px bar)');
  assert.ok(unbroken.lines >= 2, 'it is broken over more than one line (' + unbroken.lines + ')');
  assert.ok(unbroken.inside, 'and the bar stays inside the picture');
  assert.ok(unbroken.pctH <= 70, 'without covering most of the frame (' + unbroken.pctH + '%)');
  await shot('round9271-unbroken-word.png');

  // 2. a line of mixed scripts still wraps at its spaces and does not overflow.
  const mixed = 'नमस्ते दोस्तों, this line mixes देवनागरी with Latin words and ગુજરાતી લખાણ too, all on one line.';
  const scripts = await show(mixed);
  assert.ok(!scripts.overflows, 'a mixed-script line does not overflow (' + scripts.scrollW + 'px in ' + scripts.clientW + 'px)');
  assert.ok(scripts.inside, 'and stays inside the picture');
  await shot('round9271-mixed-scripts.png');

  // 3. a short line still hugs its words - breaking long words must not stretch every caption.
  const short = await show('Short line');
  assert.ok(short.pct <= 35, 'a short line stays narrow (' + short.pct + '%)');

  console.log('PASS an unbroken word breaks inside the bar (' + unbroken.lines + ' lines, ' + unbroken.pct + '% wide), mixed scripts wrap at their spaces, and a short line still hugs its words (' + short.pct + '%)');
});
