// Round 9033: the same reconciliation as round 9032, on the two share cards. A card carries its
// claim to someone who cannot check it, so the figures it draws have to be the days it says.
// Canvas text is read by overriding fillText; every figure is parsed and compared in seconds, so a
// reworded label does not touch this test but a reader that counts different days cannot pass.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const at = '2027-05-15T20:30:00';
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const back = (off) => { const d = new Date(at); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - off); return d; };
  await p.clock.install({ time: new Date(at) });

  const days = {};
  for (let i = 0; i < 96; i++) days[dk(back(i))] = i === 3 ? 0.4 : (i % 5 === 0 ? 3600 : 600);
  const total = Object.values(days).reduce((a, b) => a + b, 0);
  const inLast = (n) => Object.keys(days).filter((k) => new Date(k + 'T00:00:00') >= back(n - 1));
  const sumLast = (n) => inLast(n).reduce((a, k) => a + Math.floor(days[k]), 0);
  const bestOf = (n) => {
    const vals = inLast(n).map((k) => Math.floor(days[k])).filter((v) => v > 0);
    const top = Math.max(...vals);
    return { top, howMany: vals.filter((v) => v === top).length };
  };
  let streak = 0;
  for (let i = 0; i < 100; i++) { if (!(Math.floor(days[dk(back(i))] || 0) > 0)) break; streak++; }

  await p.evaluate((s) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
    localStorage.setItem('vp-stats.v1', JSON.stringify(s));
  }, { total, plays: 9, firstDay: dk(back(95)), days, hours: { 20: 3000 }, videos: { aaaaaaaaaaa: { secs: 6000, plays: 9, title: 'Alpha' } } });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 20000 });
  await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.waitForTimeout(700);

  const draw = async (id) => {
    await p.evaluate(() => {
      window.__texts = [];
      const P = CanvasRenderingContext2D.prototype, of = P.fillText;
      if (!P.__patched) { P.fillText = function (t) { window.__texts.push(String(t)); return of.apply(this, arguments); }; P.__patched = true; }
    });
    await p.evaluate((i) => document.getElementById(i).click(), id);
    await p.waitForTimeout(600);
    return p.evaluate(() => window.__texts.slice());
  };
  const secs = (text, where) => {
    const h = /(\d+)\s*hr/.exec(text), m = /(\d+)\s*min/.exec(text), s = /(\d+)\s*sec/.exec(text);
    assert.ok(h || m || s, where + ' prints a duration, got ' + JSON.stringify(text));
    return (h ? Number(h[1]) * 3600 : 0) + (m ? Number(m[1]) * 60 : 0) + (s ? Number(s[1]) : 0);
  };
  const near = (got, want, what) => assert.ok(Math.abs(got - want) <= 60, what + ': drawn ' + got + ' s, the days it names come to ' + Math.round(want) + ' s');
  const totalOf = (texts, marker) => {
    const i = texts.findIndex((t) => t.indexOf(marker) !== -1);
    assert.ok(i > 0, 'the card says "' + marker + '", got ' + JSON.stringify(texts.slice(0, 6)));
    return texts[i - 1];
  };
  const bestOfText = (texts) => {
    const line = texts.find((t) => /^Best days?:/.test(t));
    assert.ok(line, 'the card names its best day, got ' + JSON.stringify(texts.filter((t) => /Best/.test(t))));
    const m = /^Best days?: (\d+) days? \(([^)]+?) each\)/.exec(line);
    assert.ok(m, 'the card names how many days tie and what each held, got ' + JSON.stringify(line));
    return { howMany: Number(m[1]), each: secs(m[2], 'the best-day line') };
  };
  const streakOf = (texts) => {
    const line = texts.find((t) => /in a row/.test(t));
    assert.ok(line, 'the card draws its run of days, got ' + JSON.stringify(texts.filter((t) => /row/.test(t))));
    const m = /(at least )?(\d+) days watched in a row/.exec(line);
    assert.ok(m, 'the run line reads as a count of days, got ' + JSON.stringify(line));
    return { n: Number(m[2]), capped: !!m[1] };
  };

  const month = await draw('monthCardBtn294');
  near(secs(totalOf(month, 'watched in the last 30 days'), 'the month card total'), sumLast(30), 'the month card total against its own 30 days');
  const mBest = bestOfText(month), mWant = bestOf(30);
  assert.equal(mBest.howMany, mWant.howMany, 'the month card names every day that ties for best, got ' + mBest.howMany + ' of ' + mWant.howMany);
  near(mBest.each, mWant.top, 'the month card best day against the best of its 30 days');
  const mStreak = streakOf(month);
  assert.equal(mStreak.n, streak, 'the month card run against the consecutive days holding a whole second');
  assert.equal(mStreak.capped, false, 'a run that stops at an empty day is not a lower bound');

  const week = await draw('weekCardBtn');
  near(secs(totalOf(week, 'watched in the last 7 days'), 'the week card total'), sumLast(7), 'the week card total against its own seven days');
  const wBest = bestOfText(week), wWant = bestOf(7);
  assert.equal(wBest.howMany, wWant.howMany, 'the week card names every day that ties for best, got ' + wBest.howMany + ' of ' + wWant.howMany);
  near(wBest.each, wWant.top, 'the week card best day against the best of its seven days');
  assert.equal(streakOf(week).n, streak, 'the week card run against the same consecutive days');

  console.log('PASS 9033: both cards draw the days they name (' + JSON.stringify({ monthTotal: totalOf(month, 'watched in the last 30 days'), weekTotal: totalOf(week, 'watched in the last 7 days'), streak }) + ')');
});
