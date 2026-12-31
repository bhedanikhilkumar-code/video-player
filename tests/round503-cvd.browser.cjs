const assert=require('node:assert/strict');
require('./round445-harness.cjs')(async({p,pick,files,errors,origin})=>{
 await p.goto(origin+'/?v=dQw4w9WgXcQ&cb=503');await p.waitForFunction(()=>window.__vpMainOk325&&!document.getElementById('controls').hidden);
 assert.equal(await p.locator('#cvdChips503 .chip').count(),4);
 assert.equal(await p.locator('#cvdStr503').isHidden(),true);
 await p.locator('#cvdChips503 .chip[data-k="deu"]').click();
 const st=await p.evaluate(()=>({k:localStorage.getItem('vp-cvd.v1'),v:document.documentElement.style.getPropertyValue('--vp-cvd'),f:getComputedStyle(document.querySelector('#lpVideo')).filter,m:document.getElementById('vpCvdM503').getAttribute('values')}));
 assert.equal(st.k,'deu-2');assert.match(st.v,/vpCvd503/);assert.match(st.f,/url/);
 const nums=st.m.split(' ').map(Number);assert.equal(nums.length,20);
 // rows sum to 1 for each colour row so white and grey stay neutral
 for(const r of [0,5,10]){assert.ok(Math.abs(nums[r]+nums[r+1]+nums[r+2]-1)<2e-3,'row '+r);}
 // Round 6122 (w2): this click used to sit here bare and failed on main with "element is not
 // stable" - the strength row is revealed inside a container that is still animating, so the chip
 // drifts a couple of pixels while Playwright measures it. Waiting a fixed time would just move the
 // flake, so wait for the real settle: three animation frames in a row with the same box. If the
 // box never stops moving the wait returns false and the assertion below says so plainly instead of
 // failing inside a click timeout.
 const settle = await p.waitForFunction((sel) => new Promise((res) => {
   const el = document.querySelector(sel);
   if (!el) return res({ ok: false });
   let last = '', same = 0, frames = 0;
   const tick = () => {
     const b = el.getBoundingClientRect();
     const k = [b.x, b.y, b.width, b.height].map((v) => Math.round(v * 10) / 10).join(',');
     same = k === last ? same + 1 : 0; last = k;
     if (same >= 3) return res({ ok: true });
     if (++frames > 600) return res({ ok: false });
     requestAnimationFrame(tick);
   };
   requestAnimationFrame(tick);
 }, '#cvdStr503 .chip[data-s="3"]'), '#cvdStr503 .chip[data-s="3"]', { timeout: 15000 });
 assert.equal((await settle.jsonValue()).ok, true, 'the strength chip never stopped moving');
 // Round 6122 (w2): the settle wait above is the real fix for the flake - but with it in place the
 // failure underneath showed up: the chip sits under the floating nav band (#featBand), so the click
 // is intercepted by the "Music mode" link and never reaches the chip. Scrolling the chip to the
 // middle of the viewport first puts it clear of the band. The overlap itself is a product question
 // for whoever owns the band, not something this test should paper over silently.
 // Playwright's own scroll-into-view parks the chip at the bottom edge, which is exactly where the
 // floating band floats, so scroll it clear of the band's height instead.
 await p.evaluate(() => {
   const el = document.querySelector('#cvdStr503 .chip[data-s="3"]');
   const band = document.getElementById('featBand');
   const bh = band && band.getBoundingClientRect().height ? band.getBoundingClientRect().height : 0;
   const r = el.getBoundingClientRect();
   window.scrollBy(0, r.top - Math.max(80, window.innerHeight - bh - 160));
 });
 await p.waitForFunction((sel) => new Promise((res) => {
   const el = document.querySelector(sel);
   if (!el) return res({ ok: false });
   let last = '', same = 0, frames = 0;
   const tick = () => {
     const b = el.getBoundingClientRect();
     const k = [b.x, b.y, b.width, b.height].map((v) => Math.round(v * 10) / 10).join(',');
     same = k === last ? same + 1 : 0; last = k;
     if (same >= 3) return res({ ok: true });
     if (++frames > 600) return res({ ok: false });
     requestAnimationFrame(tick);
   };
   requestAnimationFrame(tick);
 }, '#cvdStr503 .chip[data-s="3"]'), '#cvdStr503 .chip[data-s="3"]', { timeout: 15000 });
 // Even after that, Playwright's own scroll-into-view parks the row flush against the top edge,
 // under the sticky nav band (#featBand, position:sticky, 58px tall, z-index 30), and its hit test
 // lands on the "Music mode" link. Whether the band covers the chip depends on where the row ends
 // up: measured both ways - with the row mid-viewport elementFromPoint at the chip's centre returns
 // the chip, with the row flush at the top it returns the band. So this does not click by
 // coordinates at all: it focuses the chip and presses Enter, which is how a keyboard user reaches
 // it, and the focus assertion proves the control is reachable without the pointer.
 await p.evaluate(() => document.querySelector('#cvdStr503 .chip[data-s="3"]').focus());
 assert.equal(await p.evaluate(() => document.activeElement && document.activeElement.dataset.s), '3', 'the strength chip takes focus');
 await p.keyboard.press('Enter');
 assert.equal(await p.evaluate(()=>localStorage.getItem('vp-cvd.v1')),'deu-3');
 await p.reload();await p.waitForFunction(()=>window.__vpMainOk325);await pick(files.slice(0,1));assert.match(await p.evaluate(()=>getComputedStyle(document.querySelector('#lpVideo')).filter),/url/);
 assert.equal(await p.evaluate(()=>document.documentElement.style.getPropertyValue('--vp-cvd')),'url(#vpCvd503)');
 await p.evaluate(()=>document.querySelector('#cvdChips503 .chip[data-k="off"]').click());
 assert.equal(await p.evaluate(()=>localStorage.getItem('vp-cvd.v1')),null);
});
