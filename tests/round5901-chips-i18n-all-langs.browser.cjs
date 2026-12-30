// Chips are the densest text surface in the app, and each one is painted from the
// translation table at build time, so a chip added without its Hindi and Gujarati strings
// silently stays English while the chip beside it is translated - exactly what a Hindi
// screenshot of "Dim watched: off" showed. This guard reads every chip in the rendered DOM
// in both languages and fails on any label that is still English prose, so a new chip
// without its hi/gu string breaks the build instead of shipping half-translated. Units,
// sizes, speeds, keyboard letters and language codes are not prose and are allowed.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,boot,errors})=>{
 const lang=async(lg)=>{await p.evaluate(l=>localStorage.setItem('vp-prefs.v1',JSON.stringify({lang:l,langPick360:true,lowFxHinted:true})),lg);await boot();await p.waitForTimeout(200);};
 // Every chip label that still carries an English word after the units and codes are set aside.
 const englishChips=()=>p.evaluate(()=>{
  document.querySelectorAll('details').forEach(d=>{if(!d.open){d.open=true;d.dispatchEvent(new Event('toggle'));}});
  const allowed=new Set(['en','hi','gu','qr','hd','4k','pip','ok','url','cc','eq','mp3','mp4','wav','ogg','webm','h264','aac','ai','cpu','gpu','kb','mb','gb','hz','khz','db','px','fps','ab','wifi','shift','alt','ctrl','ffmpeg','vp','youtube','tsv','vtt','m3u','opml','csv','png','jpg','json','srt','txt','shorts','music','lrc','player','ass']);
  const out=[];
  document.querySelectorAll('.chip').forEach(el=>{
   if(el.closest('[hidden]')||el.offsetParent===null&&el.tagName!=='SUMMARY')return;
   const t=(el.textContent||'').replace(/[\u0900-\u097F\u0A80-\u0AFF]/g,'').trim();
   if(!t)return;
   const words=(t.match(/[A-Za-z]{2,}/g)||[]).filter(w=>!allowed.has(w.toLowerCase()));
   if(words.length)out.push((el.id||el.className)+' :: '+el.textContent.trim());
  });
  return [...new Set(out)];
 });
 // The chip from the report, in both states and all three languages.
 const dim=()=>p.evaluate(()=>{const b=document.getElementById('dimWatchedBtn481');return b?b.textContent.trim():null;});
 await lang('en');
 assert.equal(await dim(),'Dim watched: off','English chip reads its English label');
 await p.locator('#dimWatchedBtn481').click();await p.waitForTimeout(200);
 assert.equal(await dim(),'Dim watched: on','English chip reads its on label');
 await p.locator('#dimWatchedBtn481').click();await p.waitForTimeout(200);
 await lang('hi');
 assert.equal(await dim(),'देखे हुए फीके: बंद','Hindi chip reads the Hindi off label');
 await p.locator('#dimWatchedBtn481').click();await p.waitForTimeout(200);
 assert.equal(await dim(),'देखे हुए फीके: चालू','Hindi chip reads the Hindi on label');
 await p.locator('#dimWatchedBtn481').click();await p.waitForTimeout(200);
 assert.deepEqual(await englishChips(),[],'no chip is left in English on the Hindi build');
 await lang('gu');
 assert.equal(await dim(),'જોયેલા ઝાંખા: બંધ','Gujarati chip reads the Gujarati off label');
 await p.locator('#dimWatchedBtn481').click();await p.waitForTimeout(200);
 assert.equal(await dim(),'જોયેલા ઝાંખા: ચાલુ','Gujarati chip reads the Gujarati on label');
 await p.locator('#dimWatchedBtn481').click();await p.waitForTimeout(200);
 assert.deepEqual(await englishChips(),[],'no chip is left in English on the Gujarati build');
 assert.deepEqual(errors,[]);
 console.log('PASS every chip reads its own language in en, hi and gu, and Dim watched translates in both states');
});
