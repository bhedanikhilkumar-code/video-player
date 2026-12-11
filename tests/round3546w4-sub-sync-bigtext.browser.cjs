/* Round 3546: the six subtitle sync chips size themselves in em, so the generic big-text rule
   (17px for every chip) does not reach them and they stay at 14.4px - the smallest control text
   on the screen with the text-size mode on. */
const fx = require('./vp-fixtures.cjs');
require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  const IDS = ['lpSubMinus5', 'lpSubMinus05', 'lpSubPlus05', 'lpSubPlus5', 'lpSubSyncReset', 'lpSubSaveBtn'];
  const run = async (bigText) => {
    await p.evaluate((bigText) => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, bigText })); }, bigText);
    await p.goto('http://localhost:8538/?cb=ss' + (bigText ? '1' : '0'), { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(800);
    await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
    await p.waitForTimeout(1700);
    return p.evaluate((IDS) => {
      const out = {};
      for (const id of IDS) {
        const e = document.getElementById(id);
        out[id] = e ? { fs: parseFloat(getComputedStyle(e).fontSize), txt: (e.textContent || '').trim().slice(0, 18) } : null;
      }
      const anyChip = [...document.querySelectorAll('.chip')].find((e) => e.id === 'lpPlayPauseBtn' || e.id === 'lpLoopClear');
      return { big: document.documentElement.classList.contains('big-text'), chips: out, reference: anyChip ? parseFloat(getComputedStyle(anyChip).fontSize) : null };
    }, IDS);
  };
  const big = await run(true);
  const normal = await run(false);
  console.log('MEASURED ' + JSON.stringify({ big, normal }));
  const problems = [];
  if (!big.big) problems.push('big-text mode is not on');
  for (const id of IDS) {
    if (!big.chips[id]) { problems.push(id + ' is not in the page'); continue; }
    if (big.chips[id].fs < 17) problems.push(id + ' stays at ' + big.chips[id].fs + 'px in big-text mode while another chip is ' + big.reference + 'px');
    if (normal.chips[id] && normal.chips[id].fs >= 17) problems.push(id + ' is already ' + normal.chips[id].fs + 'px without the mode, so this proves nothing');
  }
  if (problems.length) { problems.forEach((x) => console.log('FAIL ' + x)); process.exitCode = 1; return; }
  console.log('PASS 3546: the subtitle sync chips follow big-text mode, and their default size is unchanged');
});
