/* Round (w6): the backup's result line counts every section the file carries and never the settings - so a backup holding
   the person's language, theme and playback choices read "0 queued, 0 favourites, 0 playlists" and looked empty. */
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
require(path.join(process.cwd(),'tests/local-fixture.cjs'))();
const root=process.cwd();
(async()=>{
  const srv=http.createServer((q,r)=>{try{const p=path.join(root,new URL(q.url,'http://l').pathname.replace(/^\//,'')||'index.html');r.setHeader('Content-Type',p.endsWith('.html')?'text/html':'application/octet-stream');r.end(fs.readFileSync(p));}catch(e){r.writeHead(404);r.end();}});
  const origin=await new Promise(res=>srv.listen(0,'127.0.0.1',()=>res('http://127.0.0.1:'+srv.address().port)));
  const br=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-gpu']});
  const mk=async(seedQueue)=>{
    const ctx=await br.newContext({viewport:{width:390,height:844},serviceWorkers:'block',permissions:['clipboard-read','clipboard-write']});
    await ctx.route('**/*',(r)=>(r.request().url().startsWith(origin)?r.continue():r.abort()));
    await ctx.addInitScript((q)=>{if(location.hostname!=='127.0.0.1')return;localStorage.setItem('vp-tour.v1','1');
      if(!localStorage.getItem('vp-prefs.v1'))localStorage.setItem('vp-prefs.v1',JSON.stringify({lang:'en'}));
      if(!localStorage.getItem('vp-library.v1'))localStorage.setItem('vp-library.v1',JSON.stringify({hist:[],favs:[],later:[],queue:q?[{id:'own1abcdefg',title:'My own row'}]:[]}));},seedQueue);
    const p=await ctx.newPage(); p.setDefaultTimeout(20000);
    await p.goto(origin+'/',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.__vpMainOk325,null,{timeout:60000});
    await p.waitForTimeout(1200);
    return {ctx,p};
  };
  const exportLine=async(p)=>{await p.evaluate(()=>{const b=document.getElementById('libExport'); if(b)b.click();}); await p.waitForTimeout(1200);
    return p.evaluate(()=>((document.getElementById('libBackupMsg')||{}).innerText||'').replace(/\s+/g,' ').trim());};
  let fail=0; const check=(n,c,d)=>{ if(c) console.log('PASS '+n); else { console.log('FAIL '+n+' :: '+String(d).slice(0,240)); fail++; } };
  try{
    // A: an empty library, whose file still carries the person's settings
    {
      const {ctx,p}=await mk(false);
      const line=await exportLine(p);
      check('the line still says the backup started', /Backup download started/.test(line), line);
      check('the line names the settings the file carries', /Settings included\./.test(line), line);
      check('the line still counts the empty lists', /0 queued, 0 favourites, 0 playlists/.test(line), line);
      await ctx.close();
    }
    // B: a library with a row - the counts are untouched by the new sentence
    {
      const {ctx,p}=await mk(true);
      const line=await exportLine(p);
      check('a row is still counted', /1 queued, 0 favourites, 0 playlists/.test(line), line);
      check('and the settings sentence rides with it', /Settings included\./.test(line), line);
      await ctx.close();
    }
  } finally { await br.close(); srv.close(); }
  if (fail) { console.log('FAILED '+fail); process.exit(1); }
  console.log('all cases pass');
})().catch(e=>{console.error('FAIL '+(e&&e.message));process.exit(1);});
