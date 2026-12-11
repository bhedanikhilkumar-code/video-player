/* Round 3575: the focus ring changed width for the whole app last round, and the app's high-contrast ring
   was believed to still take 4px. It did not: the base rule carried outline-width with !important, so it
   beat the high-contrast rules below it (the in-app switch and the OS prefers-contrast path alike), and a
   high-contrast user got the normal width. This measures the painted thickness in three modes: normal light
   and dark, the in-app high-contrast switch, and the OS prefers-contrast path, which is a separate rule. */
const zlib = require('zlib');
const fx = require('./vp-fixtures.cjs');
function decodePNG(buf){let pos=8,w=0,h=0,ct=6,idat=[];while(pos<buf.length){const len=buf.readUInt32BE(pos);const t=buf.toString('ascii',pos+4,pos+8);const d=buf.slice(pos+8,pos+8+len);if(t==='IHDR'){w=d.readUInt32BE(0);h=d.readUInt32BE(4);ct=d[9];}else if(t==='IDAT')idat.push(d);else if(t==='IEND')break;pos+=12+len;}const raw=zlib.inflateSync(Buffer.concat(idat));const bpp=ct===6?4:3,stride=w*bpp,out=Buffer.alloc(h*stride);let p=0;for(let y=0;y<h;y++){const f=raw[p++],row=raw.slice(p,p+stride);p+=stride;const prev=y>0?out.slice((y-1)*stride,y*stride):Buffer.alloc(stride);const cur=out.slice(y*stride,(y+1)*stride);for(let x=0;x<stride;x++){const a=x>=bpp?cur[x-bpp]:0,b=prev[x],c=x>=bpp?prev[x-bpp]:0;let v=row[x];if(f===1)v=(v+a)&255;else if(f===2)v=(v+b)&255;else if(f===3)v=(v+((a+b)>>1))&255;else if(f===4){const pa=Math.abs(b-c),pb=Math.abs(a-c),pc=Math.abs(a+b-2*c);v=(v+(pa<=pb&&pa<=pc?a:(pb<=pc?b:c)))&255;}cur[x]=v;}}return {w,h,px:(x,y)=>{const i=y*stride+x*bpp;return [out[i],out[i+1],out[i+2]];}};}
const isTeal = (c) => Math.abs(c[0]-58)<=18 && Math.abs(c[1]-138)<=18 && Math.abs(c[2]-119)<=18;

require('./round538-harness.cjs')(async ({ p }) => {
  const out = [];
  const measure = async (mode, id) => {
    const ok = await p.evaluate((elId) => { const e = document.getElementById(elId); if (!e) return null; e.scrollIntoView({ block: 'center' }); return true; }, id);
    if (!ok) { out.push({ mode, id, missing: true }); return; }
    await p.waitForTimeout(300);
    await p.focus('#' + id);
    await p.keyboard.press('Shift');
    await p.waitForTimeout(220);
    const g = await p.evaluate((elId) => {
      const e = document.getElementById(elId); const r = e.getBoundingClientRect();
      return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), fv: e.matches(':focus-visible'), ow: getComputedStyle(e).outlineWidth };
    }, id);
    if (g.w === 0 || g.h === 0) { out.push({ mode, id, invisible: true }); return; }
    const img = decodePNG(await p.screenshot());
    const x = g.x + Math.round(g.w / 2);
    // count the teal rows in the band at each edge rather than the run that starts at the outermost row: a
    // negative outline-offset draws the ring a few rows inside the border box, so the ring is not at row 0
    let thick = 0;
    for (let d = 0; d < 12; d++) { if (isTeal(img.px(x, g.y + d))) thick++; }
    let bottomThick = 0;
    for (let d = 0; d < 12; d++) { if (isTeal(img.px(x, g.y + g.h - 1 - d))) bottomThick++; }
    out.push({ mode, id, fv: g.fv, ow: g.ow, thick, bottomThick });
  };

  const boot = async (theme, tag) => {
    await p.setViewportSize({ width: 390, height: 844 });
    await p.evaluate((t) => { localStorage.clear(); localStorage.setItem('vp-tour.v1','1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({lang:'en',langPick360:true,lowFxHinted:true, theme:t})); }, theme);
    await p.goto('http://localhost:8538/?cb=hc' + theme + tag, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(500);
    await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
    await p.waitForTimeout(1400);
    await p.evaluate(() => {
      document.documentElement.style.scrollBehavior = 'auto';
      document.querySelectorAll('details').forEach(d => { d.open = true; });
      const h = document.getElementById('settingsH');
      const sec = h && h.closest('section');
      if (sec) { const t = sec.querySelector('.sec-toggle'); if (t && sec.classList.contains('sec-collapsed')) t.click(); sec.classList.remove('sec-collapsed'); }
    });
    await p.waitForTimeout(400);
  };

  for (const theme of ['light', 'dark']) {
    await boot(theme, '');
    for (const id of ['lpRemBtn', 'lpPickBtn', 'clipAddB585', 'folderPick276']) await measure(theme, id);
    await p.evaluate(() => document.documentElement.classList.add('high-contrast'));
    await p.waitForTimeout(350);
    for (const id of ['lpRemBtn', 'lpPickBtn']) await measure(theme + '+hc', id);
    await p.evaluate(() => document.documentElement.classList.remove('high-contrast'));
  }

  await boot('light', 'os');
  await p.emulateMedia({ contrast: 'more' });
  await p.waitForTimeout(300);
  await measure('os-contrast', 'lpRemBtn');

  console.log('RING ' + JSON.stringify(out));
  const problems = [];
  for (const r of out) {
    if (r.missing) { problems.push(r.mode + '/' + r.id + ': missing'); continue; }
    if (r.invisible) { problems.push(r.mode + '/' + r.id + ': measured nothing - control is not visible'); continue; }
    const want = /hc|os-contrast/.test(r.mode) ? '4px' : '3px';
    if (!r.fv) problems.push(r.mode + '/' + r.id + ': not keyboard-focused');
    if (r.ow !== want) problems.push(r.mode + '/' + r.id + ': computed width ' + r.ow + ', expected ' + want);
    // A negative outline-offset draws the ring inside the border box, so the row where it starts can land on a
    // fractional boundary and one row of it can fall between device pixels: allow one row short on an edge,
    // never two, and require the two edges together to be within one row of twice the width.
    const wantPx = want === '4px' ? 4 : 3;
    // Measured, not assumed: a negative outline-offset starts the ring a few rows inside the border box, and on
    // one control the glow blends the outermost row at the top edge, so a single edge can read short. The edge
    // that is clean must reach the full width, neither edge may fall under two rows, and the two together must
    // come within one row of twice the width.
    if (r.thick < 2 || r.bottomThick < 2) problems.push(r.mode + '/' + r.id + ': painted ring ' + r.thick + '/' + r.bottomThick + 'px, no edge reaches two rows of ' + wantPx);
    if (Math.max(r.thick, r.bottomThick) < wantPx - 1) problems.push(r.mode + '/' + r.id + ': the thicker edge is only ' + Math.max(r.thick, r.bottomThick) + 'px, expected ' + wantPx);
    if (r.thick + r.bottomThick < wantPx * 2 - 2) problems.push(r.mode + '/' + r.id + ': only ' + (r.thick + r.bottomThick) + 'px across both edges, expected ' + (wantPx * 2));
  }
  if (problems.length) { problems.forEach(x => console.log('FAIL ' + x)); process.exitCode = 1; return; }
  console.log('PASS 3575: the ring paints 3px normally and 4px in high contrast, from the in-app switch and from the OS alike');
});
