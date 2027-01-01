const fs=require("fs");const L=require("./lessons.js");
(async()=>{const {Chess}=await import("../js/chess.js");const {technique}=await import("../js/explain.js");
const bad=new Set(fs.existsSync('work/bad.txt')?fs.readFileSync('work/bad.txt','utf8').trim().split('\n'):[]);const all=[];for(const f of fs.readdirSync("work").filter(f=>/^pz\d+\.txt$/.test(f)))for(const l of fs.readFileSync("work/"+f,"utf8").trim().split("\n"))try{all.push(JSON.parse(l))}catch{}
const seen=new Set(),by={};for(const p of all){const k=p.fen.split(" ").slice(0,2).join(" ");if(seen.has(k))continue;seen.add(k);(by[p.t]??=[]).push(p)}
console.log(Object.entries(by).map(([k,v])=>k+" "+v.length).join(", "));
const MAX=20,name=s=>L.find(l=>l.s===s)?.n;
// easier first: fewer moves to find, then fewer pieces on the board
const rank=a=>a.sort((x,y)=>x.sol.length-y.sol.length||x.n-y.n);
const pick=(a,n)=>{if(a.length<=n)return rank(a);const r=rank([...a]),o=[];for(let i=0;i<n;i++)o.push(r[Math.floor(i*r.length/n)]);return o};
const out=L.map(l=>{let items;if(l.k==="play")items=L.play[l.s];else if(l.s==="famous-mates")items=L.famous.map(([n,p,s])=>{let f=p;if(p.pgn){const c=new Chess();for(const m of p.pgn.split(" "))c.move(m);f=c.fen()}return[f,s,n]});
 else if(l.s==="checks-captures-threats"){const mix=[];for(const t in by)if(name(t)&&!L.find(x=>x.s===t).g.startsWith("Better"))mix.push(...by[t].slice(-3));mix.push(...(by.mixed||[]).filter(p=>p.sol.length>1).slice(0,15));items=pick(mix,30).map(p=>[p.fen,p.sol.join(" "),"",name(p.t)||""])}
 else if(l.s==="deflection")items=JSON.parse(fs.readFileSync("work/deflok.json"));
 else items=pick((by[l.s]||[]).filter(p=>!bad.has(p.fen)),MAX).map(p=>[p.fen,p.sol.join(" ")]);
 return{s:l.s,g:l.g,n:l.n,i:l.i,h:l.h,d:l.d,...(l.k?{k:l.k}:{}),items}});
fs.writeFileSync("../data/techniques.json","[\n"+out.map(x=>JSON.stringify(x)).join(",\n")+"\n]\n");console.log(out.map(o=>o.s+":"+o.items.length).join(" "))})()
