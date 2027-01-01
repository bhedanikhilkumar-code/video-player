/* Round (w6): the subscriptions import says how many channels arrived and nothing about the rows it threw away, so a
   Takeout CSV with a malformed row and a repeat read "Channels imported: 2" and left the other two unexplained. */
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
require(path.join(process.cwd(),'tests/local-fixture.cjs'))();
const root=process.cwd();
const csv='Channel Id,Channel Url,Channel Title\nUCaaaaaaaaaaaaaaaaaaaaaa,https://www.youtube.com/channel/UCaaaaaaaaaaaaaaaaaaaaaa,Alpha Channel\nnot a channel row\nUCaaaaaaaaaaaaaaaaaaaaaa,https://www.youtube.com/channel/UCaaaaaaaaaaaaaaaaaaaaaa,Alpha Channel\nUCbbbbbbbbbbbbbbbbbbbbbb,https://www.youtube.com/channel/UCbbbbbbbbbbbbbbbbbbbbbb,Beta Channel\n';
const clean='Channel Id,Channel Url,Channel Title\nUCaaaaaaaaaaaaaaaaaaaaaa,https://www.youtube.com/channel/UCaaaaaaaaaaaaaaaaaaaaaa,Alpha Channel\nUCbbbbbbbbbbbbbbbbbbbbbb,https://www.youtube.com/channel/UCbbbbbbbbbbbbbbbbbbbbbb,Beta Channel\n';
(async()=>{
  fs.writeFileSync('/tmp/chn-mixed.csv',csv); fs.writeFileSync('/tmp/chn-clean.csv',clean);
  const srv=http.createServer((q,r)=>{try{const p=path.join(root,new URL(q.url,'http://l').pathname.replace(/^\//,'')||'index.html');r.setHeader('Content-Type',p.endsWith('.html')?'text/html':'application/octet-stream');r.end(fs.readFileSync(p));}catch(e){r.writeHead(404);r.end();}});
  const origin=await new Promise(res=>srv.listen(0,'127.0.0.1',()=>res('http://127.0.0.1:'+srv.address().port)));
  const br=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-gpu']});
  const run=async(file)=>{
    const ctx=await br.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
    await ctx.route('**/*',(r)=>(r.request().url().startsWith(origin)?r.continue():r.abort()));
    await ctx.addInitScript(()=>{if(location.hostname!=='127.0.0.1')return;localStorage.setItem('vp-tour.v1','1');
      if(!localStorage.getItem('vp-prefs.v1'))localStorage.setItem('vp-prefs.v1',JSON.stringify({lang:'en'}));});
    const p=await ctx.newPage();p.setDefaultTimeout(20000);
    await p.goto(origin+'/',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.__vpMainOk325,null,{timeout:60000});
    await p.waitForTimeout(1500);
    const before=await p.evaluate(()=>document.body.innerText.split('\n').map(s=>s.trim()).filter(Boolean));
    await p.setInputFiles('#chanImportFile',file); await p.waitForTimeout(2500);
    const line=await p.evaluate((b)=>{const old=new Set(b); return document.body.innerText.split('\n').map(s=>s.trim()).filter(Boolean).filter(x=>!old.has(x)).join(' | ');},before);
    await ctx.close();
    return {line};
  };
  let fail=0; const check=(n,c,d)=>{ if(c) console.log('PASS '+n); else { console.log('FAIL '+n+' :: '+d); fail++; } };
  try{
    const r1 = await run('/tmp/chn-mixed.csv');
    check('the line still counts the channels that arrived', /Channels imported: 2/.test(r1.line), r1.line.slice(0,260));
    check('the line names the row that was not a channel', /1 row was not a channel - skipped\./.test(r1.line), r1.line.slice(0,260));
    check('the line names the repeat', /1 was a repeat - skipped/.test(r1.line), r1.line.slice(0,260));

    const r2 = await run('/tmp/chn-clean.csv');
    check('a clean file gets no skipped sentence', /Channels imported: 2/.test(r2.line) && !/skipped/.test(r2.line), r2.line.slice(0,260));
  } finally { await br.close(); srv.close(); }
  if (fail) { console.log('FAILED '+fail); process.exit(1); }
  console.log('all cases pass');
})().catch(e=>{console.error('FAIL '+(e&&e.message));process.exit(1);});
