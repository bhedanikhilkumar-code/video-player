const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Balance nudge keys": "बैलेंस खिसकाएँ कुंजियाँ બેલેન્સ ખસેડો કીઓ balance nudge kunji keys stereo pan"'));
console.log('PASS Balance nudge keys has Hindi, Gujarati and romanized finder words');
