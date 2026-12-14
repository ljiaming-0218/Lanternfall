import a from "node:assert/strict";
import {newExpMap,freshExp,moveExp,availability,applyTideRoutes} from "./expedition.js";
for(const seed of [123,777]){
 const map=newExpMap(seed);
 a.equal(map.edges.filter(e=>e.pivot).length,22);
 for(let i=1;i<=3;i++){
  const pre="e"+i, id=n=>pre+n;
  const e=freshExp(),p={gold:0};
  const move=(from,to)=>moveExp(map,e,p,id(from),id(to));
  a(move("H","L1").ok);a(availability(map,e,p,id("L1"),id("L2")).ok);a(move("L1","C2").ok);
  a(move("C2","L2").ok);
  a.equal(move("L2","C2").reason,"edge");
  a.equal(p.gold,0);
  const es=freshExp();
  a(moveExp(map,es,p,id("H"),id("C1")).ok);
  a(moveExp(map,es,p,id("C1"),id("C2")).ok);
  a(moveExp(map,es,p,id("C2"),id("R3")).ok);
  a.equal(map.nodes.get(id("R3")).expKind,"elite");
  // Exhaust states (where, used lane bits, key at zero gold).
  const key=o=>[o.id,o.mask,o.seal].join("/");
  const init={id:id("H"),mask:0,seal:false};
  const states=new Map([[key(init),init]]),reverse=new Map(),exits=[];
  const queue=[init];
  while(queue.length){
   const q=queue.shift(),n=map.nodes.get(q.id);
   if(n.id===id("U")){exits.push(key(q));continue;}
   for(const to of n.next){
    const e=freshExp();e.masks[i-1]=q.mask;e.seals[i-1]=q.seal;
    const next=map.nodes.get(to);
    a.equal(next.cabin,i);
    if(!moveExp(map,e,{gold:0},q.id,to).ok)continue;
    const o={id:to,mask:e.masks[i-1],seal:q.seal||!!next.terminal};
    if(!states.has(key(o))){states.set(key(o),o);queue.push(o);}
    if(!reverse.has(key(o)))reverse.set(key(o),[]);
    reverse.get(key(o)).push(key(q));
   }
  }
  const reachable=new Set(exits);
  for(let j=0;j<exits.length;j++)for(const from of reverse.get(exits[j])||[])if(!reachable.has(from)){reachable.add(from);exits.push(from);}
  a.equal(reachable.size,states.size,"some route on cabin "+i+" can lock out the exit");
 }
 // Migrate a v1 chart without its newly added edges, twice.
 for(let i=1;i<=3;i++){
  const prefix="e"+i, player={gold:9},exp=freshExp();exp.seals[i-1]=true;
  a.equal(availability(map,exp,player,prefix+"C3",prefix+"R3").reason,"gold");
  a(availability(map,exp,player,prefix+"C3",prefix+"G").ok);
  player.gold=10;
  a(moveExp(map,exp,player,prefix+"C3",prefix+"R3").ok);a.equal(player.gold,0);
  a.equal(availability(map,exp,player,prefix+"R3",prefix+"G").reason,"edge");
  a(availability(map,exp,player,prefix+"R3",prefix+"R4").ok);
 }
 const active=new Set(),done=new Set();
 function dfs(id){
  if(done.has(id))return;
  a(!active.has(id),"backtracking cycle "+id);active.add(id);
  for(const n of map.nodes.get(id).next)dfs(n);
  active.delete(id);done.add(id);
 }
 dfs("e1H");a.equal(done.size,map.nodes.size);
 const before=map.edges.length;
 for(const edge of map.edges.filter(e=>e.pivot))map.nodes.get(edge.from).next=map.nodes.get(edge.from).next.filter(id=>id!==edge.to);
 map.edges=map.edges.filter(e=>!e.pivot);
 applyTideRoutes(map,seed);applyTideRoutes(map,seed);a.equal(map.edges.length,before);
 a.equal(map.nodes.get("e1C2").next.filter(n=>n==="e1R3").length,1);
}
const variants=new Set();
for(let s=1;s<=256;s++){
 const aMap=newExpMap(s),bMap=newExpMap(s);
 a.deepEqual(aMap.edges,bMap.edges);
 variants.add(aMap.edges.filter(e=>e.from.endsWith("C1")&&e.pivot).map(e=>e.to).join(","));
}
a.equal(variants.size,8);
console.log("PASS all 36 nodes reachable; forward DAG; no zero-gold softlock; paid salvage never skips elite; migration idempotent.");
