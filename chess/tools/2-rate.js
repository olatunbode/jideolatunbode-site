const fs=require("fs");const W=+process.argv[2],N=+process.argv[3];const {nodes}=JSON.parse(fs.readFileSync("work/prep.json"));
const list=nodes.map((n,i)=>({i,fen:n.k+" 0 1"})).filter((x,j)=>j%N==W);const out=`work/ev${W}.txt`;const done=new Set(fs.existsSync(out)?fs.readFileSync(out,"utf8").trim().split("\n").map(l=>+l.split(" ")[0]):[]);
const cp=require("child_process").spawn(process.execPath,["node_modules/stockfish/bin/stockfish-19-single.js"]);let q=list.filter(x=>!done.has(x.i)),cur,last;
const send=s=>cp.stdin.write(s+"\n");const next=()=>{cur=q.shift();if(!cur){process.exit()}last=null;send("position fen "+cur.fen);send("go movetime 450")};
require("readline").createInterface({input:cp.stdout}).on("line",l=>{if(l=="readyok")next();const m=l.match(/depth (\d+) .*score (cp|mate) (-?\d+)/);if(m&&!/bound/.test(l))last=m;const b=l.match(/^bestmove (\S+)/);if(b&&cur){const s=cur.fen.split(" ")[1]=="w"?1:-1;let v=last?last[2]=="cp"?+last[3]*s:(last[3]>0?10000:-10000)*s:0;fs.appendFileSync(out,`${cur.i} ${v} ${b[1]} ${last?last[1]:0}\n`);next()}});
cp.stderr.on("data",d=>process.stderr.write(d));send("uci");send("setoption name Hash value 64");send("isready");
