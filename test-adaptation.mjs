import a from "node:assert/strict";
import {newExpMap,freshExp,applyRouteIncidents,availability,moveExp,tacticCounter,rememberTactics} from "./expedition.js";
import {newBattle,runEnemyTurn,parleyOffers,recruitEnemy} from "./battle.js";
import {makeRng} from "./cards.js";
import {spawnEnemy} from "./enemies.js";
{
 const q=freshExp(),g=newExpMap(777),p={hp:1,gold:0};
 const state=applyRouteIncidents(g,q,777,"e1C1");a(state);
 a(!availability(g,q,p,"e1C1","e1C2").ok);
 a(availability(g,q,p,"e1C1","e1L2").ok);
 a.equal(availability(g,q,p,"e1C1","e1C3").edge.skip,"e1C2");
 const reload=JSON.parse(JSON.stringify(q)),h=newExpMap(777);
 applyRouteIncidents(h,reload,777,"e1C1");
 applyRouteIncidents(h,reload,777,"e1C1");
 a.deepEqual(g.edges,h.edges);a.deepEqual(h.nodes.get("e1C1").next,["e1L2","e1C3"]);
 a(moveExp(h,reload,p,"e1C1","e1C3").ok);
 a.equal(p.hp,1);a.equal(p.gold,0);a.equal(reload.seals[0],false);a(!reload.trail.some(x=>x.endsWith("e1C2")));
 reload.seals[0]=true;a(moveExp(h,reload,p,"e1C3","e1G").ok);
}
for(let seed=1;seed<=80;seed++){
 for(const branch of "LCR")for(let i=1;i<=3;i++){
  const g=newExpMap(seed),e=freshExp(),p={hp:1,gold:0},pre="e"+i;
  const start=pre+branch+"1";
  if(!applyRouteIncidents(g,e,seed,start))continue;
  for(const dst of g.nodes.get(start).next){
   a(availability(g,e,p,start,dst).ok);
   const q=[dst],seen=new Set();
   while(q.length){const id=q.shift();if(seen.has(id))continue;seen.add(id);
    if(id===pre+"U")continue;
    const n=g.nodes.get(id);
    q.push(...n.next.filter(key=>!g.edges.find(edge=>edge.from===id&&edge.to===key&&!edge.closed)?.gold));
   }
   a(seen.has(pre+"U"),"event route must exit with zero gold");
  }
 }
}
{
 const exp=freshExp();
 rememberTactics(exp,"one",{bright:4,guard:2});
 rememberTactics(exp,"one",{bright:99});a.equal(exp.tactics.length,1);a.equal(tacticCounter(exp.tactics),null);
 rememberTactics(exp,"two",{bright:3,guard:1});a.equal(tacticCounter(exp.tactics),"bright");
 rememberTactics(exp,"three",{guard:5});a.equal(tacticCounter(exp.tactics),"bright");
 rememberTactics(exp,"four",{guard:5});a.equal(tacticCounter(exp.tactics),"guard");
 rememberTactics(exp,"five",{dark:3,bright:3});a.equal(exp.tactics.length,3);
 a.equal(tacticCounter([{dark:3,bright:3},{dark:3,bright:3}]),null);
 a.equal(tacticCounter([{bright:1},{bright:1}]),null);
}
function f(kind,ids=["crab"]){
 const rng=makeRng(11),p={deck:[],relics:[],baseEnergy:3,hp:64,maxHp:64,gold:15};
 const enemies=ids.map(id=>spawnEnemy(id,rng));
 const b=newBattle(p,enemies,rng,{counter:kind,allowParley:true});
 return {b,p,enemies,events:[]};
}
{
 const {b,p,enemies,events}=f("bright");
 b.turn=1;b.light=10;runEnemyTurn(p,b,events);a.equal(b.light,8);a(!b.counter.used);
 b.turn=2;b.light=10;enemies[0].intent={kind:"guard",value:2,label:"Shell up"};runEnemyTurn(p,b,events);
 a.equal(b.light,6);a(b.counter.used);
}
{
 const {b,p,enemies,events}=f("dark");
 b.turn=2;enemies[0].brine=5;enemies[0].intent={kind:"guard",value:2,label:"Shell up"};
 const hp=enemies[0].hp;runEnemyTurn(p,b,events);a.equal(enemies[0].hp,hp-2);a.equal(enemies[0].brine,1);
}
{
 const {b,p,enemies,events}=f("guard");
 b.turn=2;b.block=10;enemies[0].intent={kind:"attack",value:4,hits:2,label:"Snap claw"};
 runEnemyTurn(p,b,events);a.equal(b.block,0);a.equal(p.hp,63);a(b.counter.used);
}
{
 const {b,p,enemies,events}=f(null,["guppy"]);enemies[0].hp=1;b.light=9;
 a.deepEqual(parleyOffers(p,b,enemies[0]).map(x=>x.id),["oil"]);
 a(!recruitEnemy(p,b,enemies[0],events,"light"));a.equal(b.light,9);
 const pair=f(null,["guppy","crab"]);
 pair.enemies[0].hp=1;pair.b.light=5;
 a(recruitEnemy(pair.p,pair.b,pair.enemies[0],pair.events,"light"));
 a.equal(pair.b.light,1);a(!pair.b.over);
 const crab=f(null);crab.enemies[0].hp=1;
 a(recruitEnemy(crab.p,crab.b,crab.enemies[0],crab.events,"gold"));a.equal(crab.p.gold,0);a(crab.b.won);
}
console.log("PASS seed-locked breach reload, free route reachability, skip without rewards, habit voting and single telegraphed counters, parley payment restrictions");
