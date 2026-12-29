// Round 5984 fix (w2): the subtitle font and subtitle position chip rows had a label above them and no
// group name, so a screen reader read "Serif", "Rounded", "Monospace" (and "Raised", "High") with
// nothing saying what they change. Both rows are named groups now, named by their own labels, which
// are already translated.
const assert=require('node:assert/strict'),path=require('node:path');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
await p.waitForFunction(()=>window.lpVideo&&lpVideo.readyState>=2);
await p.locator('#lpSubFile').setInputFiles(''+path.join(__dirname,'f6-sync.vtt')+'');
await p.waitForTimeout(900);
const group=id=>p.evaluate(id=>{const g=document.getElementById(id);if(!g)return null;const l=document.getElementById(g.getAttribute('aria-labelledby')||'');return {role:g.getAttribute('role'),labelledby:g.getAttribute('aria-labelledby'),name:l?l.textContent.trim():null,chips:g.children.length};},id);
const font=await group('lpSubFont356'), pos=await group('lpSubPos356');
assert.ok(font,'the font row exists');
assert.equal(font.role,'group','the font chips are a group, got: '+JSON.stringify(font));
assert.equal(font.name,'Subtitle font','the font group is named by its label, got: '+font.name);
assert.ok(font.chips>=3,'the font chips are in the group');
assert.ok(pos,'the position row exists');
assert.equal(pos.role,'group','the position chips are a group, got: '+JSON.stringify(pos));
assert.equal(pos.name,'Subtitle position','the position group is named by its label, got: '+pos.name);
await p.click('#langBtn');
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:20000});
await p.waitForTimeout(900);
const fh=await group('lpSubFont356'), ph=await group('lpSubPos356');
assert.match(String(fh.name),/सबटाइटल फ़ॉन्ट|फ़ॉन्ट/,'the font group name is translated, got: '+fh.name);
assert.match(String(ph.name),/सबटाइटल की जगह|स्थिति/,'the position group name is translated, got: '+ph.name);
assert.deepEqual(errors,[]);console.log('PASS the subtitle font and position rows are named groups');});
