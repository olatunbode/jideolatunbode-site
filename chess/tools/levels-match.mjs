// relative strength between neighbouring levels: node match.mjs A B games
import {Chess} from "../js/chess.js";import {LEVELS,searchFor,pickMove} from "../js/levels.js";import {spawn} from "child_process";import rl from "readline";
const [A,B,G,T]=process.argv.slice(2).map(Number);
const cp=spawn(process.execPath,["node_modules/stockfish/bin/stockfish-19-lite-single.js"]);const send=s=>cp.stdin.write(s+"\n");let on=()=>{};rl.createInterface({input:cp.stdout}).on("line",l=>on(l));
const go=(ms,o)=>new Promise(r=>{const L=[];on=l=>{let m=l.match(/multipv (\d+) score (cp|mate) (-?\d+).* pv (.+)/);if(m)L[m[1]-1]={cp:m[2]=="cp"?+m[3]:null,mate:m[2]=="mate"?+m[3]:null,pv:m[4].split(" ")};m=l.match(/^bestmove (\S+)/);if(m)r({best:m[1],lines:L.filter(Boolean)})};
 send("setoption name MultiPV value "+(o.multipv||1));send("setoption name UCI_LimitStrength value "+!!o.elo);if(o.elo)send("setoption name UCI_Elo value "+o.elo);
 send("position startpos moves "+ms.join(" "));send(o.depth?"go depth "+o.depth:"go movetime "+Math.min(o.ms,T||80))});
let s=0,n=0;const t0=Date.now();
for(let g=0;g<G&&Date.now()-t0<55000;g++){const c=new Chess();const ms=[];for(let i=0;i<4;i++){const m=c.moves({verbose:true});const x=m[Math.floor(Math.random()*m.length)];c.move(x);ms.push(x.lan)}
 while(!c.isGameOver()&&ms.length<240){const a=(c.turn()=="w")==(g%2==0);const lv=LEVELS[(a?A:B)-1];const u=pickMove(lv,await go(ms,searchFor(lv)));c.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]});ms.push(u)}
 n++;if(c.isCheckmate())s+=(c.turn()=="b")==(g%2==0)?1:0;else s+=.5}
const p=Math.min(.995,Math.max(.005,s/n));console.log(`L${A} vs L${B}: ${s}/${n} => L${B} is ${Math.round(400*Math.log10(1/p-1))} stronger`);process.exit();
