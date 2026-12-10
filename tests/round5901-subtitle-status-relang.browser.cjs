// The subtitle status line under the player was written once in whatever language was live
// at that moment, so loading a file and then switching to Hindi or Gujarati left
// "Subtitles loaded: <file>" in English while every chip around it was translated.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
 const msg=()=>p.evaluate(()=>document.getElementById('lpSubMsg').textContent);
 const lang=async(n)=>{for(let i=0;i<n;i++){await p.locator('#langBtn').click();await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false');await p.waitForTimeout(400);}};
 await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
 await p.waitForFunction(()=>lpVideo.readyState>=2);
 await p.locator('#lpSubFile').setInputFiles({name:'p.vtt',mimeType:'text/vtt',buffer:Buffer.from('WEBVTT\n\n00:00:01.000 --> 00:00:03.000\nHi\n')});
 await p.waitForTimeout(700);
 assert.equal(await msg(),'Subtitles loaded: p.vtt','English status after loading a file');
 await lang(1);
 assert.equal(await msg(),'सबटाइटल जुड़ गए: p.vtt','Hindi status after the language switch');
 await lang(1);
 assert.equal(await msg(),'સબટાઇટલ જોડાયા: p.vtt','Gujarati status after the language switch');
 // The other statuses repaint too, and the off message survives a switch back to English.
 await p.evaluate(()=>document.getElementById('lpSubOff').click());
 await p.waitForTimeout(300);
 assert.equal(await msg(),'સબટાઇટલ બંધ કર્યા. પાછા લાવવા માટે ફાઇલ ફરી પસંદ કરો.','Gujarati off status');
 await lang(1);
 assert.equal(await msg(),'Subtitles turned off. Pick the file again to bring them back.','the off status follows the switch back to English');
 assert.deepEqual(errors,[]);
 console.log('PASS the subtitle status line follows the language, en/hi/gu');
});
