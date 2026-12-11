/* Round 3560: round 3557 made the mini dock's bottom strip a slider with tabIndex 0, so a keyboard user
   can land on it. The page's focus ring is drawn 3px wide at 2px outside the element, and the dock clips
   its own overflow - the strip sits 1px from the dock's bottom edge, so the ring's lower edge was cut off
   and the indicator read as a pair of side dashes. This measures the painted ring from pixels: after
   keyboard focus, the changed pixels must form a closed rectangle with all four edges present. */
const zlib = require('zlib');
const fx = require('./vp-fixtures.cjs');
function decodePNG(buf){let pos=8,w=0,h=0,ct=6,idat=[];while(pos<buf.length){const len=buf.readUInt32BE(pos);const t=buf.toString('ascii',pos+4,pos+8);const d=buf.slice(pos+8,pos+8+len);if(t==='IHDR'){w=d.readUInt32BE(0);h=d.readUInt32BE(4);ct=d[9];}else if(t==='IDAT')idat.push(d);else if(t==='IEND')break;pos+=12+len;}const raw=zlib.inflateSync(Buffer.concat(idat));const bpp=ct===6?4:3,stride=w*bpp,out=Buffer.alloc(h*stride);let p=0;for(let y=0;y<h;y++){const f=raw[p++],row=raw.slice(p,p+stride);p+=stride;const prev=y>0?out.slice((y-1)*stride,y*stride):Buffer.alloc(stride);const cur=out.slice(y*stride,(y+1)*stride);for(let x=0;x<stride;x++){const a=x>=bpp?cur[x-bpp]:0,b=prev[x],c=x>=bpp?prev[x-bpp]:0;let v=row[x];if(f===1)v=(v+a)&255;else if(f===2)v=(v+b)&255;else if(f===3)v=(v+((a+b)>>1))&255;else if(f===4){const pa=Math.abs(b-c),pb=Math.abs(a-c),pc=Math.abs(a+b-2*c);v=(v+(pa<=pb&&pa<=pc?a:(pb<=pc?b:c)))&255;}cur[x]=v;}}return {w,h,px:(x,y)=>{const i=y*stride+x*bpp;return [out[i],out[i+1],out[i+2]];}};}
require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 844, height: 390 });
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await p.goto('http://localhost:8538/?cb=ring3560', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(600);
  await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
  await p.fill('#linkInput', 'dQw4w9WgXcQ'); await p.click('#loadBtn'); await p.waitForTimeout(1500);
  for (let i = 0; i < 30; i++) { await p.evaluate(() => window.scrollBy(0, 400)); await p.waitForTimeout(100); if (await p.evaluate(() => !!document.querySelector('#playerDock.is-mini'))) break; }
  await p.waitForTimeout(900);
  const geo = await p.evaluate(() => { const d = document.querySelector('#playerDock').getBoundingClientRect(); const b = document.querySelector('#miniBar').getBoundingClientRect(); return { dock: { x: Math.round(d.left), y: Math.round(d.top), width: Math.round(d.width), height: Math.round(d.height) }, barTop: Math.round(b.top - d.top), barBottom: Math.round(b.bottom - d.top), barLeft: Math.round(b.left - d.left), barRight: Math.round(b.right - d.left), barH: Math.round(b.height) }; });
  const before = decodePNG(await p.screenshot({ clip: geo.dock }));
  // reach the strip the way a keyboard user does: Tab until it is the active element
  let reached = false;
  await p.focus('#miniTitle');
  for (let i = 0; i < 40; i++) {
    await p.keyboard.press('Tab');
    const id = await p.evaluate(() => document.activeElement && document.activeElement.id);
    if (id === 'miniBar') { reached = true; break; }
  }
  if (!reached) { console.log('FAIL keyboard focus never reached #miniBar'); process.exitCode = 1; return; }
  await p.waitForTimeout(250);
  const visible = await p.evaluate(() => document.getElementById('miniBar').matches(':focus-visible'));
  const after = decodePNG(await p.screenshot({ clip: geo.dock }));
  const changed = [];
  const yFrom = Math.max(0, geo.barTop - 8), yTo = after.h - 1;
  for (let y = yFrom; y <= yTo; y++) for (let x = 0; x < after.w; x++) {
    const a = before.px(x, y), b = after.px(x, y);
    if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) > 30) changed.push([x, y, b]);
  }
  if (!changed.length) { console.log('FAIL nothing was painted for keyboard focus'); process.exitCode = 1; return; }
  const xs = changed.map((c) => c[0]), ys = changed.map((c) => c[1]);
  const x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
  const at = (x, y) => changed.some((c) => c[0] === x && c[1] === y);
  const runLen = (fixed, horizontal, from, to) => { let n = 0; for (let i = from; i <= to; i++) { if (horizontal ? at(i, fixed) : at(fixed, i)) n++; } return n; };
  const topRun = runLen(y0, true, x0, x1), bottomRun = runLen(y1, true, x0, x1);
  // the sides are not at the bounding box's outer columns (the ring is inset), so take the longest
  // continuous vertical run of changed pixels in any column - that is a side edge if one exists
  const sideRun = (fromX, toX) => { let best = 0; for (let x = fromX; x <= toX; x++) { let run = 0; for (let y = y0; y <= y1; y++) { if (at(x, y)) { run++; if (run > best) best = run; } else run = 0; } } return best; };
  const leftRun = sideRun(x0, x0 + 12), rightRun = sideRun(x1 - 12, x1);
  const width = x1 - x0 + 1, height = y1 - y0 + 1;
  console.log('RING ' + JSON.stringify({ focusVisible: visible, box: { x0, y0, x1, y1, width, height }, bar: geo, edges: { topRun, bottomRun, leftRun, rightRun }, dockBottomRow: after.h - 1 }));
  const problems = [];
  if (!visible) problems.push('the strip is not treated as keyboard-focused');
  if (topRun < width * 0.8) problems.push('the ring has no top edge (' + topRun + ' of ' + width + 'px)');
  if (bottomRun < width * 0.8) problems.push('the ring has no bottom edge (' + bottomRun + ' of ' + width + 'px) - it is being clipped by the dock');
  if (height < 8) problems.push('the ring is only ' + height + 'px tall, so its top and bottom edges are the same pixels - the sides are cut off');
  if (leftRun < 8) problems.push('the ring has no left edge (' + leftRun + 'px tall)');
  if (rightRun < 8) problems.push('the ring has no right edge (' + rightRun + 'px tall)');
  if (y1 >= after.h - 1) problems.push('the ring reaches the dock\'s last row, so its outer edge is cut off');
  if (problems.length) { problems.forEach((x) => console.log('FAIL ' + x)); process.exitCode = 1; return; }
  console.log('PASS 3560: keyboard focus paints a closed ' + width + 'x' + height + 'px ring on the strip, inside the dock');
});
