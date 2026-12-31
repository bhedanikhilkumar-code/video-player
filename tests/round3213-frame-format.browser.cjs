const assert=require('node:assert/strict'),fs=require('node:fs');
require('./round445-harness.cjs')(async({p,pick,files})=>{
 await pick(files.slice(0,1));await p.locator('#frameMarkup490 > summary').click();
 // PNG stays the default so existing saves are unchanged.
 assert.equal(await p.locator('#fmFormat583').inputValue(),'png','PNG stays the default save format');
 await p.locator('#lpVideo').evaluate(v=>{v.currentTime=4;});await p.waitForFunction(()=>!document.querySelector('#lpVideo').seeking);
 await p.locator('#fmCapture490').click();
 // Choosing JPEG makes the marked download a real .jpg file and says so.
 await p.locator('#fmFormat583').selectOption('jpeg');
 let downloading=p.waitForEvent('download');await p.locator('#fmSave490').click();let d=await downloading;
 assert.equal(d.suggestedFilename(),'video-frame-4000-marked.jpg');await d.saveAs('/downloads/round3213-frame.jpg');
 const buf=fs.readFileSync('/downloads/round3213-frame.jpg');assert.equal(buf[0],0xFF);assert.equal(buf[1],0xD8,'downloaded file is a real JPEG');assert.ok(buf.length>1000);
 assert.ok((await p.locator('#frameMarkup490 > [role=status]').textContent()).includes('JPEG downloaded'));
 // Switching back to PNG restores the original name and bytes.
 await p.locator('#fmFormat583').selectOption('png');
 downloading=p.waitForEvent('download');await p.locator('#fmSave490').click();d=await downloading;
 assert.equal(d.suggestedFilename(),'video-frame-4000-marked.png');await d.saveAs('/downloads/round3213-frame.png');
 const png=fs.readFileSync('/downloads/round3213-frame.png');assert.equal(png[1],0x50,'downloaded file is a real PNG');
 console.log('PASS frame markup save format: PNG default, JPEG name/bytes/notice, PNG restored');
}).catch(e=>{console.error(e);process.exitCode=1});
