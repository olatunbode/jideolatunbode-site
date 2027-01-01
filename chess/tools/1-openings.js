const fs=require("fs");const {Chess}=require("chess.js");
const nodes=new Map();const rows=[];
const key=c=>c.fen().split(" ").slice(0,4).join(" ");
const root=key(new Chess());nodes.set(root,{i:0,e:{}});
for(const f of "abcde")for(const l of fs.readFileSync("openings/"+f+".tsv","utf8").trim().split("\n").slice(1)){const[eco,name,p]=l.split("\t");
 const c=new Chess();let k=root;const sans=[];for(const m of p.replace(/\d+\.+/g," ").trim().split(/\s+/)){const r=c.move(m,{strict:true});sans.push(r.san);const u=r.from+r.to+(r.promotion||"");const k2=key(c);if(!nodes.has(k2))nodes.set(k2,{i:nodes.size,e:{}});nodes.get(k).e[u]=nodes.get(k2).i;k=k2}
 rows.push({eco,name,sans,uci:0,end:nodes.get(k).i})}
fs.writeFileSync("work/prep.json",JSON.stringify({rows,nodes:[...nodes].map(([k,v])=>({k,...v}))}));console.log(nodes.size,rows.length);
const dup={};rows.forEach(r=>{(dup[r.end]=dup[r.end]||[]).push(r.name)});console.log("positions with >1 row",Object.values(dup).filter(x=>x.length>1).length, Object.values(dup).filter(x=>new Set(x).size>1).slice(0,5));
