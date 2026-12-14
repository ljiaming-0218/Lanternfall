import a from "node:assert/strict";
import {newExpMap,applyFloodRoutes,availability,moveExp,applyGuideRoute,freshExp} from "./expedition.js";
import {ramCompanion,ramPreview,runEnemyTurn} from "./battle.js";
import {spawnEnemy,ENEMY_LIBRARY} from "./enemies.js";
import {makeRng} from "./cards.js";
for(let seed=1;seed<=128;seed++){
 const m=applyFloodRoutes(newExpMap(seed),seed);
 a.equal(m.edges.filter(x=>x.bypass).length,2);
 for(const e of m.edges.filter(e=>e.ring))a(m.edges.some(r=>r.from===e.to&&r.to===e.from&&r.air===e.air));
 for(let i=1;i<=3;i++){
  const pre="e"+i; const seen=new Set([pre+"H"]), pending=[...seen];
  while(pending.length){for(const id of m.nodes.get(pending.shift()).next)if(id.startsWith(pre)&&!seen.has(id)){pending.push(id);seen.add(id);}}
  a.equal(seen.size,12);
 }
}
const m=applyFloodRoutes(newExpMap(342444),342444), e={...freshExp(),floodline:true,air:2,ally:"guppy",guide:true}, p={hp:60,gold:99,relics:[]};
a.equal(availability(m,e,p,"e1G","e2H").ok,false);
e.seals[0]=true;a.equal(availability(m,e,p,"e1G","e2H").reason,"air");
a(availability(m,e,p,"e1G","e1U").ok);a.equal(e.air,2);
e.air=3;a(moveExp(m,e,p,"e1G","e2H").ok);a.equal(e.air,6);
e.air=0;a(moveExp(m,e,p,"e1L1","e1H").ok);a.equal(p.hp,58);
applyGuideRoute(m,e,"e1L1");a(moveExp(m,e,p,"e1L1","e1R3").ok);a(e.guideUsed);
a.equal(availability(m,e,p,"e1L1","e1R3").reason,"used");
a.equal(availability(m,e,p,"e2C3","e2R4").reason,"winch");
e.haulByCabin=[null,1];a(availability(m,e,p,"e2C3","e2R4").ok);
const rng=makeRng(4), target=spawnEnemy("hermit",rng), crab=spawnEnemy("crab",rng);
const heavy=ENEMY_LIBRARY.hermit.moves.find(m=>m.interruptible);
target.intent=heavy;target.block=9;
const b={companion:"guppy",enemies:[target,crab],companionUsed:false};
const hp=target.hp, otherHp=crab.hp;
a.equal(ramPreview(target).value,9);
a(!ramCompanion(p,b,{...target},[]));
a(ramCompanion(p,b,target,[]));a.equal(target.hp,hp);a.equal(crab.hp,otherHp);a.equal(target.block,3);
a.equal(target.intent.value,9);a.equal(heavy.value,14);
a(!ramCompanion(p,b,crab,[]));
const maw=spawnEnemy("maw",rng);maw.charging=true;maw.intent={kind:"charge",label:"test"};
a(ramCompanion(p,{companion:"crab",enemies:[maw]},maw,[]));a.equal(maw.charging,false);a.equal(maw.intent.kind,"stagger");
maw.intent={kind:"attack",value:22,charge:true,label:"test"};
a(ramCompanion(p,{companion:"crab",enemies:[maw]},maw,[]));a.equal(maw.intent.value,16);
console.log("PASS 128 flood charts reachability, oxygen/bypass/tunnel/cache invariants, targeted ram, block and boss charge.");
