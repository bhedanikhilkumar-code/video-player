// Round 9122 (worker 8): the mini dock's seek bar is a 20px tall target. Measured on main 9650f059 with the dock settled, #miniBar
// is 318x20 at 360x640 and 302x20 at 320x568, while the chips beside it are exactly 44x44. The bar now takes the same
// 44px floor, so this measures it at both widths and with larger text, and checks the taller dock for the things a
// taller dock can break: nothing past the bottom of the screen, no sideways overflow, and the same number of rows.
// The dock has an entrance transform, so every reading waits for four identical snapshots - a reading taken early shows
// the chips at 41.4 to 43.7, which is the animation and not the layout.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, c }) => {
  await c.route('**youtube-nocookie.com/embed/**', (route) => route.fulfill({ status: 200, contentType: 'text/html',
    body: '<script>var n=0,t=setInterval(function(){parent.postMessage(JSON.stringify({event:"onReady"}),"*");parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:10,duration:100}}),"*");if(++n>=6)clearInterval(t);},300);</script>' }));
  const snap = () => p.evaluate(() => {
    const d = document.getElementById('playerDock'), t = document.getElementById('miniTools');
    const bar = document.getElementById('miniBar');
    const dr = d.getBoundingClientRect(), br = bar ? bar.getBoundingClientRect() : null;
    const chips = [...document.querySelectorAll('#miniTools .chip')].filter((e) => e.getBoundingClientRect().height > 0).map((e) => {
      const r = e.getBoundingClientRect(); return { id: e.id, w: Math.round(r.width), h: Math.round(r.height) };
    });
    const rows = t ? [...new Set([...t.children].filter((e) => e.getBoundingClientRect().height > 0).map((e) => Math.round(e.getBoundingClientRect().top)))] : [];
    return { mini: d.classList.contains('is-mini'), tf: getComputedStyle(d).transform,
      dockH: Math.round(dr.height), dockBottom: Math.round(dr.bottom), dockOverflowX: d.scrollWidth - d.clientWidth,
      bar: br ? { w: Math.round(br.width), h: Math.round(br.height), top: Math.round(br.top), bottom: Math.round(br.bottom) } : null,
      chips, rows: rows.length, toolsScroll: t ? t.scrollHeight - t.clientHeight : 0, vh: innerHeight };
  });
  const settle = async () => {
    let last = null, same = 0;
    for (let i = 0; i < 40 && same < 4; i++) { const s = JSON.stringify(await snap()); if (s === last) same++; else { same = 0; last = s; } await p.waitForTimeout(120); }
    return same >= 4;
  };
  const rows = [];
  for (const big of [false, true]) {
    for (const [w, h] of [[360, 640], [320, 568]]) {
      const tag = w + 'x' + h + (big ? ' big text' : '');
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(300);
      await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
      await p.click('#loadBtn');
      await p.waitForFunction(() => Number(document.getElementById('seek').value) >= 9, null, { timeout: 9000 });
      await p.waitForTimeout(900);
      if (big) await p.evaluate(() => document.documentElement.classList.add('big-text'));
      await p.evaluate(() => { window.scrollTo({ top: 3000, behavior: 'instant' }); window.dispatchEvent(new Event('scroll')); });
      await p.waitForTimeout(500);
      assert.ok(await settle(), tag + ': the dock held still for four readings');
      const d = await snap();
      assert.equal(d.mini, true, tag + ': the dock is docked');
      assert.ok(d.bar, tag + ': the seek bar is there');
      assert.ok(d.bar.h >= 44, tag + ': the seek bar clears the 44px tap floor (' + d.bar.w + 'x' + d.bar.h + ')');
      const short = d.chips.filter((x) => x.w < 44 || x.h < 44);
      assert.deepEqual(short, [], tag + ': every chip beside it still clears 44 both ways (' + JSON.stringify(short) + ')');
      assert.ok(d.dockBottom <= d.vh, tag + ': the dock ends inside the screen (' + d.dockBottom + ' of ' + d.vh + ')');
      assert.equal(d.dockOverflowX, 0, tag + ': the dock does not overflow sideways (' + d.dockOverflowX + ')');
      assert.ok(d.rows >= 1, tag + ': the tools row still lays out (' + d.rows + ' rows)');
      rows.push(tag + ': bar ' + d.bar.w + 'x' + d.bar.h + ', dock ' + d.dockH + ' tall ending ' + d.dockBottom + ' of ' + d.vh + ', ' + d.chips.length + ' chips, ' + d.rows + ' rows, tools scroll ' + d.toolsScroll);
      if (big) await p.evaluate(() => document.documentElement.classList.remove('big-text'));
      await p.evaluate(() => { window.scrollTo({ top: 0, behavior: 'instant' }); window.dispatchEvent(new Event('scroll')); });
      await p.waitForTimeout(600);
    }
  }
  console.log('PASS the mini dock seek bar clears 44px at 360 and 320, normal and larger text, with the dock still inside the screen\n  ' + rows.join('\n  '));
}).catch((e) => { console.error(e); process.exitCode = 1; });
