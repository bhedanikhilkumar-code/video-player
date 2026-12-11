// Round 7601: the frame save and the loop strip both promise to work for a link that allows it, and only the
// local-file path had a test. This serves a real mp4 from another origin with CORS allowed and byte ranges,
// the way a link that permits capture behaves, and drives both saves from it.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7601-lp-save-from-link.browser.cjs
const assert=require('node:assert/strict'),http=require('http'),run=require('./round445-harness.cjs');
run(async({p,boot,bytes,c,errors})=>{
  const srv=http.createServer((req,res)=>{
    const total=bytes.length, range=req.headers.range;
    res.setHeader('Access-Control-Allow-Origin','*');
    res.setHeader('Accept-Ranges','bytes');
    res.setHeader('Content-Type','video/mp4');
    if(range){
      const m=/bytes=(\d+)-(\d*)/.exec(range), start=+m[1], end=m[2]?+m[2]:total-1;
      res.writeHead(206,{'Content-Range':'bytes '+start+'-'+end+'/'+total,'Content-Length':end-start+1});
      res.end(bytes.slice(start,end+1));
    } else { res.writeHead(200,{'Content-Length':total}); res.end(bytes); }
  });
  await new Promise(r=>srv.listen(0,'127.0.0.1',r));
  const link='http://127.0.0.1:'+srv.address().port+'/clip.mp4';
  try{
    await boot();
    await c.route('**/clip.mp4', r=>r.continue());
    await p.evaluate(()=>{
      window.__saved=[];
      HTMLAnchorElement.prototype.click=function(){ window.__saved.push({download:this.download,href:this.href}); };
    });
    await p.evaluate(l=>{document.querySelector('#lpLinkIn303').value=l;document.querySelector('#lpLinkGo303').click();},link);
    await p.waitForFunction(()=>document.querySelector('#lpVideo').readyState>=2,null,{timeout:15000});
    await p.waitForTimeout(700);
    await p.evaluate(()=>{document.querySelector('#lpVideo').currentTime=6;});
    await p.waitForTimeout(800);
    const at=await p.evaluate(()=>document.querySelector('#lpVideo').currentTime);
    const stamp=t=>{const m=Math.floor(t/60),sec=t-m*60;return m+'m'+(sec<10?'0':'')+(Math.round(sec*100)/100)+'s';};
    await p.evaluate(()=>document.querySelector('#lpSaveFrame7598').click());
    await p.waitForFunction(()=>window.__saved.length===1,null,{timeout:10000});
    const frame=await p.evaluate(async()=>{
      const s=window.__saved[0], r=await fetch(s.href), buf=await r.arrayBuffer(), u=new Uint8Array(buf);
      return {name:s.download,size:u.length,sig:Array.from(u.slice(0,4))};
    });
    assert.equal(frame.name,'clip-'+stamp(at)+'.png','the frame is named from the link and the playhead: '+frame.name);
    assert.deepEqual(frame.sig,[137,80,78,71],'and a link that allows it really is captured');
    assert.ok(frame.size>5000,'with a picture in it: '+frame.size+' bytes');
    await p.evaluate(()=>{document.querySelector('#lpVideo').currentTime=4;});
    await p.waitForTimeout(500);
    await p.evaluate(()=>document.querySelector('#lpSetA').click());
    await p.evaluate(()=>{document.querySelector('#lpVideo').currentTime=9;});
    await p.waitForTimeout(500);
    await p.evaluate(()=>document.querySelector('#lpSetB').click());
    await p.waitForTimeout(500);
    await p.evaluate(()=>document.querySelector('#lpSaveStrip7600').click());
    await p.waitForFunction(()=>window.__saved.length===2,null,{timeout:30000});
    const strip=await p.evaluate(async()=>{
      const s=window.__saved[1], r=await fetch(s.href), buf=await r.arrayBuffer(), u=new Uint8Array(buf);
      const bmp=await createImageBitmap(new Blob([u],{type:'image/png'}));
      return {name:s.download,size:u.length,w:bmp.width,h:bmp.height};
    });
    assert.match(strip.name,/^clip-\d+m[\d.]+s-\d+m[\d.]+s-strip\.png$/,'the strip is named from the link and its loop: '+strip.name);
    assert.ok(strip.w>1500,'and it really holds a strip of frames: '+strip.w+'x'+strip.h);
    assert.ok(strip.size>8000,'with pictures in it: '+strip.size+' bytes');
    assert.deepEqual(errors,[]);
    console.log('PASS: a link that allows capture saves both a frame and a loop strip');
  } finally { srv.close(); }
});
