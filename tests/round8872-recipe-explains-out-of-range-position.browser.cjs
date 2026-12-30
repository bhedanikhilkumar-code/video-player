// A shorter copy changes this playback position, not the saved recipe.
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { execFileSync } = require('node:child_process');
require('./round445-harness.cjs')(async ({ p, files, boot }) => {
  const expected = {
    en: ['Saved spot: 90 seconds. It is past the end of this file, so this copy opened at 34.9 seconds. The recipe keeps the original spot for a longer copy.', 'Recipe restored. Press Play when ready.'],
    hi: ['सहेजा गया समय: 90 सेकंड। यह इस फ़ाइल के अंत के बाद है, इसलिए यह कॉपी 34.9 सेकंड पर खुली। लंबी कॉपी के लिए रेसिपी मूल समय रखती है।', 'रेसिपी बहाल हुई. तैयार होने पर चलाएं दबाएं.'],
    gu: ['સાચવેલો સમય: 90 સેકન્ડ. તે આ ફાઇલના અંતથી આગળ છે, એટલે આ નકલ 34.9 સેકન્ડે ખૂલી. લાંબી નકલ માટે રેસિપી મૂળ સમય સાચવે છે.', 'રેસિપી પાછી મૂકી. તૈયાર હો ત્યારે ચલાવો દબાવો.']
  };
  for (const [lang, [clamped, quiet]] of Object.entries(expected)) {
    await p.evaluate(lang => {const prefs=JSON.parse(localStorage.getItem('vp-prefs.v1'));prefs.lang=lang;localStorage.setItem('vp-prefs.v1',JSON.stringify(prefs));},lang);
    await boot();
    await p.locator('#localExchange276').evaluate(el => el.open = true);
    const file = files[0];
    const status = p.locator('#recipeStatus276');
    const read = async position => {
      const recipe = {format:'vp-local-playlist',version:1,files:[{name:file.name,size:file.buffer.length}],index:0,position};
      await p.locator('#recipeJSON276').setInputFiles({name:'recipe.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(recipe))});
      await p.waitForFunction(() => !document.getElementById('recipeLocate276').disabled);
      await p.locator('#recipeMedia276').setInputFiles(file);
    };
    const restore = async time => {
      await p.locator('#recipeApply276').click();
      await p.waitForFunction(time => { const v=document.getElementById('lpVideo'); return v.readyState>=2&&!v.seeking&&Math.abs(v.currentTime-time)<.025; },time);
    };
    await read(90); await restore(34.9);
    assert.equal(await status.textContent(), clamped, `${lang}: explains the saved and opened positions`);
    // Restoring the same recipe again must still name the original 90 seconds.
    await restore(34.9);
    assert.equal(await status.textContent(), clamped, `${lang}: the requested position was not changed`);
    await read(8); await restore(8);
    assert.equal(await status.textContent(), quiet, `${lang}: no warning for a position inside the file`);
  }
  // The headerless WebM has no usable duration at loadedmetadata. Its eventual clamp
  // must report the learned position as well, not silently restore as the old route did.
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp8872-'));
  try {
    const name = path.join(dir, 'Short.webm');
    execFileSync('ffmpeg', ['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=12','-t','6','-c:v','libvpx','-f','webm','-live','1',name]);
    await p.evaluate(() => {
      const prefs = JSON.parse(localStorage.getItem('vp-prefs.v1'));
      prefs.lang = 'en'; localStorage.setItem('vp-prefs.v1', JSON.stringify(prefs));
    });
    await boot();
    await p.locator('#localExchange276').evaluate(el => el.open = true);
    await p.evaluate(() => {
      const v = document.getElementById('lpVideo');
      v.addEventListener('loadedmetadata', () => { window.durationAtMetadata8872 = v.duration; }, { once: true });
    });
    const recipe = {format:'vp-local-playlist',version:1,files:[{name:'Short.webm',size:fs.statSync(name).size}],index:0,position:90};
    await p.locator('#recipeJSON276').setInputFiles({name:'recipe.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(recipe))});
    await p.waitForFunction(() => !document.getElementById('recipeLocate276').disabled);
    await p.locator('#recipeMedia276').setInputFiles(name);
    await p.locator('#recipeApply276').click();
    const status = p.locator('#recipeStatus276');
    await p.waitForFunction(() => document.getElementById('recipeStatus276').textContent.includes('Saved spot: 90 seconds.'));
    assert.equal(await p.evaluate(() => window.durationAtMetadata8872 === Infinity), true, 'this exercised the deferred duration path');
    const v = await p.locator('#lpVideo').evaluate(el => ({time:el.currentTime, length:Number(el.dataset.lenKnown8812)||el.duration}));
    assert.ok(Math.abs(v.length - v.time - 0.1) < 0.01, 'the shorter file opens just inside its learned length');
    const shown = Number(v.time.toFixed(3));
    assert.equal(await status.textContent(), `Saved spot: 90 seconds. It is past the end of this file, so this copy opened at ${shown} seconds. The recipe keeps the original spot for a longer copy.`);
  } finally { fs.rmSync(dir, { recursive:true, force:true }); }
  console.log('PASS recipe clamp notice and quiet normal restore in three languages, including a clamp after duration is learned');
}).catch(error => { console.error(error); process.exitCode = 1; });
