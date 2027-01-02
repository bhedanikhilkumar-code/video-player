/* Round 17695 (w3-storage): one day keeps one heading, and days older than yesterday get their own date heading instead of
   being swept into Yesterday. Measured at 390x844 on the tip with the clock pinned at 2 Jan 2027 10:00: three rows on the
   same day (00:00:10, 12:00, 23:59) all sat under a single Today heading; two rows on 1 Jan (00:00:05 and 23:30) sat under
   a single Yesterday heading; and rows 6, 8 and 30 days old each sat under their own dated heading ("Sun, Dec 27, 2026",
   "Fri, Dec 25, 2026", "Thu, Dec 3, 2026") with "Watched N days ago" on the row - none of them labelled yesterday. */
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const root=process.cwd();
(async()=>{
  const srv=http.createServer((q,r)=>{try{const f=path.join(root,new URL(q.url,'http://l').pathname.replace(/^\//,'')||'index.html');r.setHeader('Content-Type',f.endsWith('.html')?'text/html':'application/octet-stream');r.end(fs.readFileSync(f));}catch(e){r.writeHead(404);r.end();}});
  const origin=await new Promise((res,rej)=>{srv.once('error',rej);srv.listen(0,'127.0.0.1',()=>res('http://127.0.0.1:'+srv.address().port));});
  const br=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-gpu']});
  const ctx=await br.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
  await ctx.route('**/*',(r)=>(r.request().url().startsWith(origin)?r.continue():r.abort()));
  const p=await ctx.newPage();p.setDefaultTimeout(25000);
  await p.clock.install({time:new Date('2027-01-02T10:00:00+05:30')});
  await p.goto(origin+'/',{waitUntil:'commit'});
  await p.waitForFunction(()=>window.__vpMainOk325,null,{timeout:60000});
  await p.evaluate(()=>{localStorage.clear();localStorage.setItem('vp-tour.v1','1');
    localStorage.setItem('vp-prefs.v1',JSON.stringify({lang:'en',langPick360:true,lowFxHinted:true}));
    const t=(iso)=>new Date(iso).getTime();
    const rows=[
      {id:'aaaaaaaaaaa',title:'Same Day A',ts:t('2027-01-02T00:00:10+05:30')},
      {id:'bbbbbbbbbbb',title:'Same Day B',ts:t('2027-01-02T12:00:00+05:30')},
      {id:'ccccccccccc',title:'Same Day C',ts:t('2027-01-02T23:59:00+05:30')},
      {id:'ddddddddddd',title:'Yest Early',ts:t('2027-01-01T00:00:05+05:30')},
      {id:'eeeeeeeeeee',title:'Yest Late',ts:t('2027-01-01T23:30:00+05:30')},
      {id:'fffffffffff',title:'Six Days',ts:t('2026-12-27T10:00:00+05:30')},
      {id:'ggggggggggg',title:'Eight Days',ts:t('2026-12-25T10:00:00+05:30')},
      {id:'hhhhhhhhhhh',title:'Old Thirty',ts:t('2026-12-03T10:00:00+05:30')}];
    localStorage.setItem('vp-library.v1',JSON.stringify({queue:[],favs:[],later:[],hist:rows,pls:[]}));});
  await p.reload({waitUntil:'load'});
  await p.waitForFunction(()=>window.__vpMainOk325,null,{timeout:60000});
  await p.clock.runFor(1500);
  await p.evaluate(()=>{const b=document.getElementById('lhHist');if(b)b.click();});
  await p.clock.runFor(1300);
  const tree=await p.evaluate(()=>{const l=document.getElementById('histList');if(!l)return [];
    return Array.from(l.querySelectorAll('li')).map((li)=>{const txt=String(li.textContent||'').replace(/\s+/g,' ').trim();
      const isHead=/Clear this day/i.test(txt);
      const head=isHead?txt.replace(/Queue this day.*$/,'').trim():null;
      const row=isHead?null:txt.replace(/Watched .*$/,'').trim();
      return {isHead,head,row,txt:txt.slice(0,80)};});});
  const heads=tree.filter((x)=>x.isHead).map((x)=>x.head);
  const group=(title)=>{let cur=null;const out=[];tree.forEach((x)=>{if(x.isHead)cur=x.head;else if(x.row&&x.row.indexOf(title)===0)out.push(cur);});return out;};
  let fail=0;
  const check=(n,c,d)=>{if(c)console.log('PASS '+n);else{console.log('FAIL '+n+' :: '+d);fail++;}};
  try{
    check('the same day draws one Today heading',heads.filter((h)=>/^Today$/i.test(String(h))).length===1,JSON.stringify(heads));
    check('all three rows of that day sit under Today',['Same Day A','Same Day B','Same Day C'].every((t)=>JSON.stringify(group(t))===JSON.stringify(['Today'])),JSON.stringify(['Same Day A','Same Day B','Same Day C'].map((t)=>group(t))));
    check('yesterday draws one Yesterday heading',heads.filter((h)=>/^Yesterday$/i.test(String(h))).length===1,JSON.stringify(heads));
    check('both rows of yesterday sit under Yesterday',['Yest Early','Yest Late'].every((t)=>JSON.stringify(group(t))===JSON.stringify(['Yesterday'])),JSON.stringify(['Yest Early','Yest Late'].map((t)=>group(t))));
    check('a six-day-old row gets its own dated heading',/^Sun, Dec 27, 2026$/.test(String(group('Six Days')[0])),JSON.stringify(group('Six Days')));
    check('an eight-day-old row gets its own dated heading',/^Fri, Dec 25, 2026$/.test(String(group('Eight Days')[0])),JSON.stringify(group('Eight Days')));
    check('a thirty-day-old row gets its own dated heading',/^Thu, Dec 3, 2026$/.test(String(group('Old Thirty')[0])),JSON.stringify(group('Old Thirty')));
    const olderRows=tree.filter((x)=>!x.isHead&&/Six Days|Eight Days|Old Thirty/.test(String(x.row)));
    check('no old row is labelled yesterday',olderRows.every((x)=>!/yesterday/i.test(x.txt)),JSON.stringify(olderRows.map((x)=>x.txt)));
    check('each old row counts its days',/Watched 6 days ago/.test(String(olderRows[0]&&olderRows[0].txt))&&/Watched 8 days ago/.test(String(olderRows[1]&&olderRows[1].txt))&&/Watched 30 days ago/.test(String(olderRows[2]&&olderRows[2].txt)),JSON.stringify(olderRows.map((x)=>x.txt)));
  } finally { await br.close(); srv.close(); }
  if(fail){console.log('FAILED '+fail);process.exit(1);}
  console.log('all cases pass');
})().catch(e=>{console.error('FAIL '+(e&&e.message));process.exit(1);});
