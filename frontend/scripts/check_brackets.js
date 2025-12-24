const fs = require('fs');
const path = require('path');
const p = path.join(__dirname, '..', 'app', '(tabs)', 'Logged_In', 'admintools.jsx');
const s = fs.readFileSync(p, 'utf8');
const counts = {
  '{': (s.match(/{/g) || []).length,
  '}': (s.match(/}/g) || []).length,
  '(': (s.match(/\(/g) || []).length,
  ')': (s.match(/\)/g) || []).length,
  '[': (s.match(/\[/g) || []).length,
  ']': (s.match(/\]/g) || []).length,
};
console.log('file:', p);
console.log('counts:', counts);

// find first index where bracket depth negative for {}, ()
function findMismatch(open, close) {
  let depth = 0;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === open) depth++;
    if (s[i] === close) depth--;
    if (depth < 0) return i;
  }
  return null;
}
console.log('first negative } at index', findMismatch('{','}'));
console.log('first negative ) at index', findMismatch('(',')'));
console.log('first negative ] at index', findMismatch('[',']'));
