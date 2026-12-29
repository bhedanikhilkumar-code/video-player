// Round 6002 fix (w2): the subtitle timing row had a label above it and no group name, so a screen
// reader read "-5 s, earlier, 0.0 s, later, Reset, Save synced subtitles" with nothing saying what they
// act on. The row is a named group now, named by its own label, which is already translated.
const assert=require('node:assert/strict'),path=require('node:path');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
await p.waitForFunction(()=>window.lpVideo&&lpVideo.readyState>=2);
await p.locator('#lpSubFile').setInputFiles(''+path.join(__dirname,'f6-sync.vtt')+'');
await p.waitForTimeout(900);
const group=()=>p.evaluate(()=>{const g=document.getElementById('lpSubSync');const id=g.getAttribute('aria-labelledby');const l=id?document.getElementById(id):null;return {role:g.getAttribute('role'),labelledby:id,name:l?l.textContent.trim():null,chips:g.querySelectorAll('button').length};});
const en=await group();
assert.equal(en.role,'group','the timing row is a group, got: '+JSON.stringify(en));
assert.equal(en.labelledby,'lpSubSyncLab','the row is named by its own label');
assert.equal(en.name,'Subtitle sync (timing)','the name reads the label, got: '+en.name);
assert.ok(en.chips>=4,'the timing chips are inside the group, got: '+en.chips);
await p.click('#langBtn');
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:20000});
await p.waitForTimeout(900);
const hi=await group();
assert.match(String(hi.name),/सबटाइटल सिंक \(समय\)/,'the group name follows the language, got: '+hi.name);
assert.equal(hi.role,'group','the group survives a language switch');
assert.deepEqual(errors,[]);console.log('PASS the subtitle timing row is a named group in both languages');});
