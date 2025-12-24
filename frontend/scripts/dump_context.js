const fs = require('fs');
const path = require('path');
const p = path.join(__dirname, '..', 'app', '(tabs)', 'Logged_In', 'admintools.jsx');
const s = fs.readFileSync(p, 'utf8');
const idx = 7172;
console.log('slice:', s.slice(idx-40, idx+40));
console.log('chars and codes:');
for (let i = idx-10; i < idx+10; i++) {
  const ch = s[i];
  console.log(i, JSON.stringify(ch), ch ? ch.charCodeAt(0) : null);
}
