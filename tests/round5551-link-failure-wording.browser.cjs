const assert=require('node:assert/strict');
const http=require('node:http');
require('./round538-harness.cjs')(async({p,errors})=>{
// A failing direct link used to be reported with the picked-file line: "This file could not
// be played. Try a format your browser supports or choose Next file." The user did not encode
// that video and cannot re-encode it, so the advice cannot be acted on. A link now gets link
// advice, and a picked file keeps the file advice.
const srv=http.createServer((q,r)=>{r.writeHead(404,{'Content-Type':'text/html'});r.end('<html>gone</html>');});
await new Promise(r=>srv.listen(8680,r));
try{
  const out=await p.evaluate(async()=>{
    const v=document.getElementById('lpVideo'), msg=document.getElementById('lpSessionMsg');
    const wait=async(pat,ms)=>{const started=Date.now();let last='';
      while(Date.now()-started<ms){last=(msg.textContent||'').trim();if(pat.test(last))return last;await new Promise(r=>setTimeout(r,100));}
      return last;};
    v.src='http://localhost:8680/missing5551.mp4'; v.load();
    const link=await wait(/could not be played|link/i,6000);
    const dt=new DataTransfer();
    // round 5593 sniffs the first bytes: an mp4 ftyp box keeps this media that will not decode.
    dt.items.add(new File([new Uint8Array([0,0,0,0x18,0x66,0x74,0x79,0x70,0x6d,0x70,0x34,0x32,0,0,0,0,1,2,3,4,5,6,7,8])],'junk5551.mp4',{type:'video/mp4'}));
    const input=document.getElementById('lpFile'); input.files=dt.files;
    input.dispatchEvent(new Event('change',{bubbles:true}));
    const file=await wait(/could not be played|is empty/i,6000);
    return {link,file};
  });
  assert.ok(/link/i.test(out.link),'a failing link is called a link, got: '+JSON.stringify(out));
  assert.ok(!/This file could not be played/i.test(out.link),'a failing link is not called a file, got: '+JSON.stringify(out));
  assert.ok(!/format your browser supports/i.test(out.link),'a failing link does not get format advice the user cannot act on, got: '+JSON.stringify(out));
  assert.ok(/This file could not be played/i.test(out.file),'a picked file still gets the file message, got: '+JSON.stringify(out));
  assert.deepEqual(errors,[]);
  console.log('PASS link failure says link, picked file failure still says file: '+out.link+' / '+out.file);
} finally { await new Promise(r=>srv.close(r)); }
});
