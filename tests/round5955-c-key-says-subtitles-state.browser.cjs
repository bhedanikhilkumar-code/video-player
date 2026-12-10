// Round 5955 fix (w2): with a file open the C key flipped the subtitle track silently. Between two
// cues nothing on screen said whether captions were on, while every neighbouring file-player key
// (O repeat, W night sound, V mono, F2 equalizer) names its new state in a short toast.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.evaluate(()=>{document.getElementById('controls').hidden=false;if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();});
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
await p.waitForFunction(()=>lpVideo.readyState>=2,null,{timeout:15000});
await p.locator('#lpSubFile').setInputFiles(require('path').join(__dirname,'f6-sync.vtt'));
await p.waitForTimeout(800);
const state=()=>p.evaluate(()=>({modes:[...lpVideo.querySelectorAll('track')].map(t=>t.track&&t.track.mode),toast:(()=>{const t=document.getElementById('vpToast');return t&&t.classList.contains('show')?t.textContent.trim():''})()}));
await p.click('#langBtn');
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:20000});
await p.waitForTimeout(900);
await p.evaluate(()=>{if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();});
await p.keyboard.press('c');await p.waitForTimeout(500);
let s=await state();
assert.deepEqual(s.modes,['hidden'],'C should hide the subtitle track, modes: '+JSON.stringify(s.modes));
assert.match(s.toast,/सबटाइटल बंद/,'C should say the subtitles are off, toast: '+JSON.stringify(s.toast));
await p.keyboard.press('c');await p.waitForTimeout(500);
s=await state();
assert.deepEqual(s.modes,['showing'],'C should show the subtitle track again, modes: '+JSON.stringify(s.modes));
assert.match(s.toast,/सबटाइटल चालू/,'C should say the subtitles are on, toast: '+JSON.stringify(s.toast));
assert.deepEqual(errors,[]);console.log('PASS the C key names the subtitle state');});
