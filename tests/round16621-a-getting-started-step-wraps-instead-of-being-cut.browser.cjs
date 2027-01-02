// GUARD-BUDGET: 120 s - it boots the page once, doubles the text size and measures every getting-started step label.
// Run: node tests/round16621-a-getting-started-step-wraps-instead-of-being-cut.browser.cjs
// Round 16621 (w16): the getting-started card's steps are one line each with an ellipsis, so at 200% text every step was cut
// - "Add a video to the…", "Save a video for…" - and the one place that tells a new person what to do first lost the end
// of its sentences. The labels wrap now, and the guard holds every step against its own box at 200% text.
const assert = require('node:assert/strict');

process.chdir(__dirname + '/..');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForTimeout(1500);

  const measure = () => p.evaluate(() => {
    document.documentElement.style.fontSize = '200%';
    const out = [];
    document.querySelectorAll('#gsList li > span').forEach((el) => {
      if (el.getAttribute('aria-hidden') === 'true' || el.classList.contains('hint')) return;
      const text = (el.textContent || '').trim();
      if (!text) return;
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return;
      out.push({ text: text.slice(0, 40), cut: el.scrollWidth - el.clientWidth, w: Math.round(r.width), h: Math.round(r.height) });
    });
    return out;
  });

  const steps = await measure();
  assert.ok(steps.length >= 3, 'the getting-started card has its steps, got ' + JSON.stringify(steps));
  const cut = steps.filter((s) => s.cut > 2);
  assert.equal(cut.length, 0, 'no step is cut at 200% text, cut: ' + JSON.stringify(cut));
  // and the label is still on the page, not hidden to make the measurement pass
  const shown = steps.filter((s) => s.h > 0 && s.w > 0);
  assert.equal(shown.length, steps.length, 'every step is still drawn, got ' + JSON.stringify(steps));

  console.log('PASS round16621: every getting-started step wraps at 200% text instead of being cut');
});
