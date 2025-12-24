const fs = require('fs');
const path = require('path');
const p = path.join(__dirname, '..', 'app', '(tabs)', 'Logged_In', 'admintools.jsx');
const s = fs.readFileSync(p, 'utf8');
const start = 7160; const end = 7208;
console.log('slice full:\n' + s.slice(start, end));
for (let i = start; i < end; i++) {
  const ch = s[i];
  if (ch === '<' || ch === '>' || ch === '\n' || ch === '\r')
    console.log(i, JSON.stringify(ch), ch ? ch.charCodeAt(0) : null, '-', s.slice(i, i+10));
}
