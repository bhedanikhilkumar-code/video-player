const assert=require('node:assert/strict');
const m=JSON.parse(require('fs').readFileSync(require('path').join(__dirname,'..','manifest.webmanifest'),'utf8'));
const acc=m.file_handlers[0].accept;
assert.ok(acc['audio/mp4'].includes('.m4b'),'.m4b audiobooks open with the app');
assert.ok(acc['audio/ogg'].includes('.oga'));
assert.ok(acc['video/3gpp'].includes('.3gp'));
for(const [mime,exts] of Object.entries(acc)){assert.ok(/^(audio|video)\//.test(mime));assert.ok(exts.every(e=>/^\.[a-z0-9]+$/.test(e)),mime);}
console.log('PASS the installed app opens .m4b, .oga and .3gp files');
