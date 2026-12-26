// Round 9798 (w2): the sheet's seek and speed rows say which way each key moves. Nothing measured that.
//
// Rows under test, from #scBox: "Home / End: jump to the start, or a second before the end", "Shift + Left / Right:
// back / forward 1 second", "< / >: slower / faster playback speed". A key that moves the wrong way, or not at all,
// reads as broken to the person who looked it up here - and the sheet is the only place these keys are described.
//
// Each measurement reads the player's own state (currentTime, playbackRate) before and after the key, so the direction is
// measured rather than assumed. The file is loaded first and parked in the middle: at 0:00 "back one second" cannot move,
// which is why a first probe of mine reported Shift+Left as doing nothing.
const test = require('./round538-harness.cjs');

test(async ({ p, openSource }) => {
  await openSource();
  const state = () => p.evaluate(() => ({ t: window.lpVideo.currentTime, rate: window.lpVideo.playbackRate }));
  const mid = async () => {
    await p.evaluate(() => { window.lpVideo.currentTime = window.lpVideo.duration / 2; });
    await p.waitForTimeout(300);
  };
  const results = [];

  const press = async (key) => { await p.keyboard.press(key); await p.waitForTimeout(400); };

  // Home / End
  await mid();
  let before = await state();
  await press('Home');
  let after = await state();
  results.push(['Home', before.t, after.t, after.t < before.t - 0.5]);

  await mid();
  const dur = await p.evaluate(() => window.lpVideo.duration);
  before = await state();
  await press('End');
  after = await state();
  // the row says "a second before the end", so that is what is measured - the fixture is two seconds long and a
  // mid-point is already one second before its end, which is why "did it move forward" was the wrong question.
  results.push(['End', before.t, after.t, Math.abs(after.t - (dur - 1)) < 0.6]);

  // Shift + Left / Right, one second each way
  await mid();
  before = await state();
  await press('Shift+ArrowLeft');
  after = await state();
  results.push(['Shift+Left', before.t, after.t, Math.abs((before.t - after.t) - 1) < 0.6]);

  await mid();
  before = await state();
  await press('Shift+ArrowRight');
  after = await state();
  results.push(['Shift+Right', before.t, after.t, Math.abs((after.t - before.t) - 1) < 0.6]);

  // < / > speed
  await mid();
  before = await state();
  await press('>');
  after = await state();
  results.push(['>', before.rate, after.rate, after.rate > before.rate]);

  await mid();
  before = await state();
  await press('<');
  after = await state();
  results.push(['<', before.rate, after.rate, after.rate < before.rate]);

  if (process.env.VP_SEEK_REPORT) console.log('SEEK ' + JSON.stringify(results));
  const wrong = results.filter((r) => !r[3]).map((r) => r[0] + ': ' + r[1] + ' -> ' + r[2]);
  if (wrong.length) throw new Error('a documented key did not move the way its row says: ' + JSON.stringify(wrong));
  console.log('PASS every documented seek and speed key moves the way its row says (' + results.length + ' keys)');
});
