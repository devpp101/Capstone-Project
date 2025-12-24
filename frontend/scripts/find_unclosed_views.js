const fs=require('fs');
const path=require('path');
const p=path.join(__dirname,'..','app','(tabs)','Logged_In','admintools.jsx');
const s=fs.readFileSync(p,'utf8');
const opens=[];
const regex = /<\/(\w+)>|<(\w+)([^>]*?)>|<\/(\w+)\s*>/g;
let m; let idx=0;
while((m=regex.exec(s))){
  const [full, closeTag, openTag] = m;
  const pos = m.index;
  if(openTag){
    // ignore self-closing like <View />
    if(/\/>\s*$/.test(full) || /\/\w+\s*\/\s*>$/.test(full)){
      // self closing
    } else {
      opens.push({tag: openTag, pos});
    }
  }
  if(closeTag){
    // find last open of same tag
    for(let i=opens.length-1;i>=0;i--){
      if(opens[i].tag===closeTag){ opens.splice(i,1); break; }
    }
  }
}
console.log('unclosed count', opens.length);
for(const o of opens.slice(0,20)){
  const line = s.slice(0,o.pos).split('\n').length;
  console.log(o.tag, 'at', o.pos, 'line', line, 'context:\n', s.slice(Math.max(0,o.pos-80), o.pos+80));
}
