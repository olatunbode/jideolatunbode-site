const fs=require("fs");const {Chess}=require("chess.js");
(async()=>{const {hash}=await import("../js/book.js");
const F=require("./families.js");const {rows,nodes}=JSON.parse(fs.readFileSync("work/prep.json"));
const ev={};for(const w of [0,1,2,3])if(fs.existsSync(`work/ev${w}.txt`))for(const l of fs.readFileSync(`work/ev${w}.txt`,"utf8").trim().split("\n")){const[i,v,b]=l.split(" ");ev[i]=[+v,b]}
console.log("evals",Object.keys(ev).length,"of",nodes.length);
const K=new Map(nodes.map((n,i)=>[n.k,i]));const key=c=>c.fen().split(" ").slice(0,4).join(" ");
const h=s=>{let a=5381;for(const c of s)a=(Math.imul(a,33)^c.charCodeAt(0))>>>0;let b=7;for(const c of s)b=(Math.imul(b,31)+c.charCodeAt(0))>>>0;return a.toString(36)+b.toString(36).slice(0,3)};
const fams=[...F,{g:"Rare openings",n:"Rare and offbeat openings",m:".",p:"",s:"w",k:[],i:"Openings that you will meet only now and then. Some are jokes, and some are traps.",w:"Look up the line after you meet it in a game.",b:"Develop, take the centre and castle. That answers most surprises.",x:"Most of these are rare for a good reason. Check the engine's verdict beside each line."}];
const slug=s=>s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
const lines=[],ids=new Set(),byS=new Map();rows.forEach(r=>{const fi=fams.findIndex(f=>new RegExp(f.m).test(r.name));const s=r.sans.join(" "),id=h(s);if(ids.has(id))throw id;ids.add(id);byS.set(s,lines.length);lines.push([id,r.eco,r.name,fi,s,r.end,0])});
const nodeLine=nodes.map(()=>-1);lines.forEach((l,i)=>nodeLine[l[5]]=i);
const walk=s=>{const c=new Chess();let n=null,i=0;for(const m of s.split(" ").filter(Boolean)){c.move(m,{strict:true});i=K.get(key(c));if(i===undefined)throw new Error("out of book "+s);if(nodeLine[i]>=0)n=lines[nodeLine[i]]}return{c,i,n}};
const out=fams.map((f,fi)=>{const{c}=walk(f.p);const k=f.k.map(s=>{if(byS.has(s))return lines[byS.get(s)][0];const{i,n}=walk(s);const id=h(s);if(ids.has(id))throw id;ids.add(id);lines.push([id,n[1],n[2],fi,s,i,1]);byS.set(s,lines.length-1);return id});
 return{slug:slug(f.n),n:f.n,g:f.g,s:f.s,p:f.p,fen:c.fen(),i:f.i,w:f.w,b:f.b,x:f.x,k}});
// named lines at or below each node (positions, each counted once)
const memo=new Map();const below=i=>{if(memo.has(i))return memo.get(i);const s=new Set(nodeLine[i]>=0?[i]:[]);memo.set(i,s);for(const u in nodes[i].e)for(const x of below(nodes[i].e[u]))s.add(x);return s};
nodes.forEach((_,i)=>below(i));
const N=nodes.map((n,i)=>[hash(n.k),ev[i]?.[0]??0,ev[i]?.[1]??"",memo.get(i).size,Object.entries(n.e).map(([u,j])=>u+":"+j).join(" "),nodeLine[i]]);
if(new Set(N.map(n=>n[0])).size!==N.length)throw "hash clash";
const wr=(f,a)=>fs.writeFileSync("../data/"+f,"[\n"+a.map(x=>JSON.stringify(x)).join(",\n")+"\n]\n");
wr("lines.json",lines);wr("nodes.json",N);wr("openings.json",out);
console.log(lines.length,"lines incl extras",lines.filter(l=>l[6]).length,"families",out.length);console.log(out.map(o=>o.slug+":"+lines.filter(l=>!l[6]&&l[3]===out.indexOf(o)).length).join(" "));
let css="/* Chess pieces by Colin M.L. Burnett (GPLv2+), from the lichess project */\n";for(const c of"wb")for(const p of"KQRBNP"){const s=fs.readFileSync(`pieces/${c}${p}.svg`,"utf8").replace(' style="color-scheme:light only"',"");css+=`.${c}${p}{background-image:url("data:image/svg+xml,${encodeURIComponent(s).replace(/%20/g," ").replace(/%3D/g,"=").replace(/%3A/g,":").replace(/%2F/g,"/").replace(/%22/g,"'")}")}\n`}
fs.writeFileSync("../css/pieces.css",css);
})();
