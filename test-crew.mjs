import a from "node:assert/strict";
import {callCompanion,parleyStatus,recruitEnemy,newBattle,playCard,dialLimit,startPlayerTurn} from "./battle.js";
import {makeCard,makeRng,cardDef,draftChoices} from "./cards.js";
import {spawnEnemy} from "./enemies.js";
function f(ids=["guppy"],opts={}){
 const rng=makeRng(77), p={hp:64,maxHp:64,baseEnergy:3,relics:[],deck:[]};
 const enemies=ids.map(id=>spawnEnemy(id,rng));
 const b=newBattle(p,enemies,rng,opts);b.energy=3; const events=[];
 return {p,b,enemies,events,play(id,i=0){
  const card=makeCard(id);b.hand=i?[makeCard("tideGuard"),card]:[card];
  return playCard(p,b,card,enemies[0],events);
 }};
}
{
 const x=f(["guppy"],{allowParley:true,keeper:"tidehunter"});
 const e=x.enemies[0];e.hp=6;e.maxHp=20;e.block=100;
 a(!parleyStatus(x.b,e).ok);
 x.b.light=0;a(x.play("keeperPact",1));
 a.equal(parleyStatus(x.b,e).limit,40);a.equal(parleyStatus(x.b,e).cost,1);
 a(recruitEnemy(x.p,x.b,e,x.events));a(x.b.won);a.equal(x.b.companion,e.id);
 a(!callCompanion(x.p,x.b,x.events));
}
for(const [id,flag] of [["hermit",true],["maw",true],["guppy",false]]){
 const x=f([id],{allowParley:flag});
 x.enemies[0].hp=1;a(!recruitEnemy(x.p,x.b,x.enemies[0],x.events));a.equal(x.b.energy,3);
}
{
 const x=f(["crab","jelly"],{allowParley:true,companion:"guppy"});
 for(const e of x.enemies)e.hp=1;
 x.b.energy=1;a(!recruitEnemy(x.p,x.b,x.enemies[0],x.events));x.b.energy=3;
 a(recruitEnemy(x.p,x.b,x.enemies[0],x.events));
 a.equal(x.b.companion,"crab");a.equal(x.b.energy,1);a(!x.b.over);
 a(!recruitEnemy(x.p,x.b,x.enemies[1],x.events));
}
for(const id of ["crab","guppy","jelly"]){
 const x=f(["maw"],{companion:id});
 x.b.drawPile=[makeCard("tideGuard")];
 a(callCompanion(x.p,x.b,x.events));a(!callCompanion(x.p,x.b,x.events));
 if(id==="crab")a.equal(x.b.block,7);
 if(id==="guppy"){a.equal(x.b.light,7);a.equal(x.b.hand.length,1);}
 if(id==="jelly")a.equal(x.enemies[0].brine,4);
}
{
 const x=f(["maw"],{keeper:"lamplighter"});
 a(x.play("keeperMirror"));a.equal(x.b.light,9);
 x.b.light=3;a(x.play("keeperMirror",1));a(x.b.lightFromRight);
 startPlayerTurn(x.p,x.b,x.events);a(!x.b.lightFromRight);
 x.b.light=5;a(x.play("tideGuard"));a(x.play("tideGuard"));a.equal(x.b.light,6);
 a(x.play("tideGuard"));a.equal(x.b.light,6);
}
{
 const x=f(["maw"],{keeper:"bellwright"});x.b.light=0;
 a(x.play("keeperSwing",1));a.equal(dialLimit(x.b),2);
 startPlayerTurn(x.p,x.b,x.events);a.equal(dialLimit(x.b),1);
 x.b.dialCount=1;a(x.play("keeperSwing"));a.equal(x.b.energy,4);
}
for(let i=1;i<100;i++)a(draftChoices(makeRng(i),7,true).every(c=>!c.id.startsWith("keeper")));
for(const id of ["keeperMirror","keeperPact","keeperSwing"])a(cardDef(makeCard(id,true)).expeditionOnly);
console.log("PASS recruit thresholds and costs, elite/guardian exclusions, ally replacement and limits, three assist effects, unique dual-face cards");
