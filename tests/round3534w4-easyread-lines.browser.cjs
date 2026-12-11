/* Round 3534: the easier-reading setting says "wider letter and line spacing" and
   sets line-height 1.65 - which is exactly the line-height these paragraphs already
   have. Letter spacing changes; line spacing does not. */
const fx = require('./vp-fixtures.cjs');
require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  const run = async (easyRead) => {
    await p.evaluate((easyRead) => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, easyRead })); }, easyRead);
    await p.goto('http://localhost:8538/?cb=er' + (easyRead ? '1' : '0'), { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(700);
    await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
    await p.waitForTimeout(1600);
    return p.evaluate(() => {
      const ratio = (el) => {
        if (!el) return null;
        const st = getComputedStyle(el);
        const fs = parseFloat(st.fontSize);
        const lh = st.lineHeight === 'normal' ? fs * 1.2 : parseFloat(st.lineHeight);
        return { r: Math.round((lh / fs) * 100) / 100, ls: st.letterSpacing, fs };
      };
      const hints = [...document.querySelectorAll('.hint')].filter((e) => (e.textContent || '').trim().length > 40 && e.offsetWidth);
      return { on: document.documentElement.classList.contains('easy-read'), hint: ratio(hints[0]), hintCount: hints.length, p: ratio(document.querySelector('.r239-desc') || document.querySelector('p')) };
    });
  };
  const easy = await run(true);
  const plain = await run(false);
  console.log('MEASURED ' + JSON.stringify({ easy, plain }));
  const problems = [];
  if (!easy.on) problems.push('easy-read mode is not on');
  if (!easy.hint || !plain.hint) problems.push('no hint paragraph was found to measure');
  if (easy.hint && easy.hint.ls === plain.hint.ls) problems.push('letter spacing did not change either (' + easy.hint.ls + ')');
  if (plain.hint && plain.hint.r !== 1.65) problems.push('the default line spacing changed to ' + plain.hint.r);
  if (easy.hint && easy.hint.r < 1.85) problems.push('easy-read line spacing is only ' + easy.hint.r);
  if (easy.hint && plain.hint && easy.hint.r <= plain.hint.r + 0.1) problems.push('line spacing is ' + easy.hint.r + ' in easy-read against ' + plain.hint.r + ' normally, so the "line spacing" half of the setting does nothing');
  if (problems.length) { problems.forEach((x) => console.log('FAIL ' + x)); process.exitCode = 1; return; }
  console.log('PASS 3534: easier reading widens both letter and line spacing');
});
