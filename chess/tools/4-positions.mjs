// Plays quick games between weak levels and keeps positions where one move is clearly best. Original positions, engine-checked.
import {Chess} from "../js/chess.js";import {LEVELS,searchFor,pickMove} from "../js/levels.js";import {technique,facts,pieces,VAL,win,other,outcome} from "../js/explain.js";
import {spawn} from "child_process";import rl from "readline";import fs from "fs";
const W=process.argv[2],MIN=+process.argv[3];
const cp=spawn(process.execPath,["node_modules/stockfish/bin/stockfish-19-lite-single.js"]);const send=s=>cp.stdin.write(s+"\n");let on=()=>{};rl.createInterface({input:cp.stdout}).on("line",l=>on(l));
export const go=(fen,o)=>new Promise(r=>{const L=[];on=l=>{let m=l.match(/multipv (\d+) score (cp|mate) (-?\d+) (?!lower|upper).*?pv (.+)/);if(m)L[m[1]-1]={cp:m[2]=="cp"?+m[3]:null,mate:m[2]=="mate"?+m[3]:null,pv:m[4].trim().split(" ")};m=l.match(/^bestmove (\S+)/);if(m)r({best:m[1],lines:L.filter(Boolean)})};
 send("setoption name MultiPV value "+(o.multipv||1));send("setoption name UCI_LimitStrength value "+!!o.elo);if(o.elo)send("setoption name UCI_Elo value "+o.elo);send("position fen "+fen);send(o.depth?"go depth "+o.depth:"go movetime "+o.ms)});
const file=c=>x=>x;
function plan(fen,u){ // strategic label for a quiet best move
 const c=new Chess(fen),me=c.turn(),foe=other(me),m=c.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]});const P=pieces(c),f=m.to[0],rel=me=="w"?+m.to[1]:9-m.to[1];
 const mat=s=>pieces(new Chess(fen)).filter(p=>p.color==s&&p.type!="k").reduce((t,p)=>t+VAL[p.type],0);
 if(m.captured&&mat(me)-mat(foe)>=3&&"qrbn".includes(m.captured)&&VAL[m.captured]==VAL[m.piece]&&c.attackers(m.to,foe).length)return"trade-when-ahead";
 if(m.captured)return"";
 if(m.isKingsideCastle()||m.isQueensideCastle())return"castle";
 if(m.piece=="r"&&!P.some(p=>p.type=="p"&&p.square[0]==f)&&f!=m.from[0])return"open-file";
 if(m.piece=="n"&&rel>=5&&rel<=6&&!c.inCheck()){const pd=c.attackers(m.to,me).some(s=>c.get(s).type=="p");const fx=f.charCodeAt(0);const kick=P.some(p=>p.type=="p"&&p.color==foe&&Math.abs(p.square.charCodeAt(0)-fx)==1&&(me=="w"?+p.square[1]>+m.to[1]:+p.square[1]<+m.to[1]));if(pd&&!kick)return"outpost"}
 if(m.piece=="p"&&rel>=5&&rel<8){const fx=f.charCodeAt(0);if(!P.some(p=>p.type=="p"&&p.color==foe&&Math.abs(p.square.charCodeAt(0)-fx)<=1&&(me=="w"?+p.square[1]>+m.to[1]:+p.square[1]<+m.to[1])))return"passed-pawn"}
 return""}
const t0=Date.now();let games=0,seen=new Set(),got={};const out=`work/pz${W}.txt`;
while(Date.now()-t0<MIN*6e4){const c=new Chess();const lv=()=>LEVELS[1+Math.floor(Math.random()*5)];const A=[lv(),lv()];for(let i=0;i<6;i++){const m=c.moves();c.move(m[Math.floor(Math.random()*m.length)])}
 let prev=null;games++;
 while(!c.isGameOver()&&c.history().length<130&&Date.now()-t0<MIN*6e4){const fen=c.fen();
  const r=await go(fen,{depth:9,multipv:2});const a=r.lines[0],b=r.lines[1];
  if(a&&b){const wa=win(a),wb=win(b),gap=wa-wb,k=fen.split(" ").slice(0,2).join(" ");
   let lab="";const quiet=!["x"].includes("");
   if(!seen.has(k)){
    if((a.mate>0&&!(b.mate>0))||(wa>65&&gap>18&&wb<80))lab="tactic";
    else if(wa>42&&wb<25&&a.mate==null)lab="defend";
    else if(gap>4&&Math.abs(a.cp)<700&&plan(fen,r.best))lab="plan";}
   if(lab){seen.add(k);const d=await go(fen,{ms:500,multipv:2});const a=d.lines[0],b=d.lines[1];if(a&&b){const wa=win(a),wb=win(b),gap=wa-wb;let tag="";
     if(lab=="tactic"&&d.best==r.best&&((a.mate>0&&!(b.mate>0))||(wa>70&&gap>20))){
       // keep the solution while each of our moves stays the only good one
       const sol=[a.pv[0]];const x=new Chess(fen);x.move({from:a.pv[0].slice(0,2),to:a.pv[0].slice(2,4),promotion:a.pv[0][4]});let ok=true,j=1;const pv=a.pv;
       const want=a.mate>0?2*a.mate-1:5;let cur=a;
       while(!x.isGameOver()&&sol.length<want){const o=await go(x.fen(),{depth:12});const ru=o.best;x.move({from:ru.slice(0,2),to:ru.slice(2,4),promotion:ru[4]});if(x.isGameOver())break;const mine=await go(x.fen(),{ms:250,multipv:2});const p=mine.lines[0],q=mine.lines[1];const uniq=!q||(p.mate>0?!(q.mate>0)||p.mate==1:win(p)-win(q)>15);if(!uniq){if(a.mate>0)ok=false;break}sol.push(ru,mine.best);x.move({from:mine.best.slice(0,2),to:mine.best.slice(2,4),promotion:mine.best[4]})}
       if(ok&&!(a.mate>0&&!x.isCheckmate()))tag=technique(fen,a.mate>0?sol:a.pv);if(tag||ok)fs.appendFileSync(out,JSON.stringify({t:tag||"mixed",fen,sol,pv:a.pv.slice(0,8),s:a.mate>0?"#"+a.mate:a.cp,s2:b.mate!=null?"#"+b.mate:b.cp,n:pieces(c).length})+"\n"),got[tag||"mixed"]=(got[tag||"mixed"]||0)+1}
     else if(lab=="defend"&&d.best==r.best&&wa>42&&wb<28){tag="stop-the-threat";fs.appendFileSync(out,JSON.stringify({t:tag,fen,sol:[d.best],pv:a.pv.slice(0,8),s:a.cp,s2:b.mate!=null?"#"+b.mate:b.cp,n:pieces(c).length})+"\n");got[tag]=(got[tag]||0)+1}
     else if(lab=="plan"&&d.best==r.best&&gap>5&&a.mate==null){tag=plan(fen,d.best);if(tag){fs.appendFileSync(out,JSON.stringify({t:tag,fen,sol:[d.best],pv:a.pv.slice(0,8),s:a.cp,s2:b.mate!=null?"#"+b.mate:b.cp,n:pieces(c).length})+"\n");got[tag]=(got[tag]||0)+1}}}}}
  const L=A[c.turn()=="w"?0:1];const u=L.kind=="human"?pickMove(L,await go(fen,searchFor(L))):(await go(fen,{ms:20,elo:L.elo})).best;c.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]});}
}
console.log(W,games,"games",JSON.stringify(got));process.exit();
