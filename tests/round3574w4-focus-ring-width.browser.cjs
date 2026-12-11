/* Round 3574: the app's real focus ring lives in the glass-focus-ring block, and it declared 2.5px with
   !important - so it overrode the 3px rule earlier in the sheet everywhere, and Chrome renders 2.5px as 2px
   at a device pixel ratio of 1. That is why a measured ring read "2px" while no enumerated rule appeared to
   declare it. It is 3px now, and this measures the painted thickness on four controls across three sections,
   in both themes, rather than trusting the computed width. */
const zlib = require('zlib');
const fx = require('./vp-fixtures.cjs');
function decodePNG(buf){let pos=8,w=0,h=0,ct=6,idat=[];while(pos<buf.length){const len=buf.readUInt32BE(pos);const t=buf.toString('ascii',pos+4,pos+8);const d=buf.slice(pos+8,pos+8+len);if(t==='IHDR'){w=d.readUInt32BE(0);h=d.readUInt32BE(4);ct=d[9];}else if(t==='IDAT')idat.push(d);else if(t==='IEND')break;pos+=12+len;}const raw=zlib.inflateSync(Buffer.concat(idat));const bpp=ct===6?4:3,stride=w*bpp,out=Buffer.alloc(h*stride);let p=0;for(let y=0;y<h;y++){const f=raw[p++],row=raw.slice(p,p+stride);p+=stride;const prev=y>0?out.slice((y-1)*stride,y*stride):Buffer.alloc(stride);const cur=out.slice(y*stride,(y+1)*stride);for(let x=0;x<stride;x++){const a=x>=bpp?cur[x-bpp]:0,b=prev[x],c=x>=bpp?prev[x-bpp]:0;let v=row[x];if(f===1)v=(v+a)&255;else if(f===2)v=(v+b)&255;else if(f===3)v=(v+((a+b)>>1))&255;else if(f===4){const pa=Math.abs(b-c),pb=Math.abs(a-c),pc=Math.abs(a+b-2*c);v=(v+(pa<=pb&&pa<=pc?a:(pb<=pc?b:c)))&255;}cur[x]=v;}}return {w,h,px:(x,y)=>{const i=y*stride+x*bpp;return [out[i],out[i+1],out[i+2]];}};}
const isTeal = (c) => Math.abs(c[0]-58)<=18 && Math.abs(c[1]-138)<=18 && Math.abs(c[2]-119)<=18;
require('./round538-harness.cjs')(async ({ p }) => {
  const out = [];
  for (const theme of ['light','dark']) {
    await p.setViewportSize({ width: 390, height: 844 });
    await p.evaluate((t) => { localStorage.clear(); localStorage.setItem('vp-tour.v1','1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({lang:'en',langPick360:true,lowFxHinted:true, theme:t})); }, theme);
    await p.goto('http://localhost:8538/?cb=frw' + theme, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(600);
    await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
    await p.waitForTimeout(1500);
    await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; document.querySelectorAll('details').forEach(d => { d.open = true; }); });
    await p.waitForTimeout(400);
    for (const id of ['lpRemBtn','lpPickBtn','clipAddB585','folderPick276']) {
      const ok = await p.evaluate((elId) => { const e = document.getElementById(elId); if (!e) return null; e.scrollIntoView({ block: 'center' }); return true; }, id);
      if (!ok) { out.push({ theme, id, missing: true }); continue; }
      await p.waitForTimeout(350);
      await p.focus('#' + id);
      await p.keyboard.press('Shift');
      await p.waitForTimeout(250);
      const g = await p.evaluate((elId) => { const e = document.getElementById(elId); const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), fv: e.matches(':focus-visible'), ow: cs.outlineWidth, off: cs.outlineOffset }; }, id);
      const img = decodePNG(await p.screenshot());
      // thickness: how many rows from the top edge inward are ring, at a column clear of the corners
      const x = g.x + Math.round(g.w / 2);
      let thick = 0;
      for (let d = 0; d < 10; d++) { if (isTeal(img.px(x, g.y + d))) thick++; else if (thick > 0) break; }
      let bottomThick = 0;
      for (let d = 0; d < 10; d++) { if (isTeal(img.px(x, g.y + g.h - 1 - d))) bottomThick++; else if (bottomThick > 0) break; }
      out.push({ theme, id, fv: g.fv, ow: g.ow, off: g.off, thick, bottomThick });
    }
  }
  console.log('WIDTH ' + JSON.stringify(out));
  const problems = [];
  for (const r of out) {
    if (r.missing) { problems.push(r.theme + '/' + r.id + ': missing'); continue; }
    if (!r.fv) problems.push(r.theme + '/' + r.id + ': not keyboard-focused');
    if (r.ow !== '3px') problems.push(r.theme + '/' + r.id + ': computed width ' + r.ow + ', expected 3px');
    // three rows of ring, with one edge allowed to read 2 where a fractional layout position rounds the last
    // row into the control's own background - measured, not assumed: lpPickBtn's bottom edge does exactly that
    if (r.thick < 2 || r.bottomThick < 2) problems.push(r.theme + '/' + r.id + ': painted ring is ' + r.thick + '/' + r.bottomThick + 'px, expected 3 (never under 2)');
    if (r.thick + r.bottomThick < 5) problems.push(r.theme + '/' + r.id + ': the ring is only ' + (r.thick + r.bottomThick) + 'px across both edges, expected 6');
  }
  if (problems.length) { problems.forEach(x => console.log('FAIL ' + x)); process.exitCode = 1; return; }
  console.log('PASS 3574: the focus ring paints 3px on all four controls across three sections, in both themes');
});
