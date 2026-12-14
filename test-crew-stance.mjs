import a from "node:assert/strict";
import {newBattle, playCard, callCompanion, ramCompanion, ramPreview, parleyStatus, parleyOffers, runEnemyTurn} from "./battle.js";
import {ENEMY_LIBRARY, spawnEnemy, intentBadge} from "./enemies.js";
import {makeRng,makeCard} from "./cards.js";
function trial(stance,id,ally="guppy"){
 const rng=makeRng(12), p={hp:64,maxHp:64,gold:50,relics:[],deck:[],baseEnergy:3};
 const e=spawnEnemy(id,rng);
 const b=newBattle(p,[e],rng,{companion:ally,companionStance:stance,contractParley:true,allowParley:true});
 b.energy=3;
 return {p,e,b};
}
function darkStrike({p,e,b},target=e){
 b.light=2;b.hand=["tideGuard","lampStrike","tideGuard"].map(id=>makeCard(id));
 a(playCard(p,b,b.hand[1],target,[]));
}
{
 const {p,e,b}=trial("lamp","crab"); b.light=6;
 b.hand=["tideGuard","tideGuard","tideGuard","lampStrike"].map(id=>makeCard(id));
 b.drawPile=[makeCard("tideGuard")];
 a(!ramCompanion(p,b,e,[]));a(callCompanion(p,b,[]));
 a.equal(b.light,8);a.equal(b.hand.length,5);a.equal(b.energy,3);
 a(!callCompanion(p,b,[]));
}
{
 const x=trial("tide","hermit"); const {p,e,b}=x;
 e.intent={...ENEMY_LIBRARY.hermit.moves.find(m=>m.interruptible)};
 const other=spawnEnemy("crab",b.rng);b.enemies.push(other);const otherHP=other.hp;
 a(!callCompanion(p,b,[]));a.equal(ramPreview(e,b),null);
 darkStrike(x);a.equal(e.brine,2);a.equal(e.intent.value,9);
 a.equal(ramPreview(other,b),null);a.deepEqual(ramPreview(e,b),{kind:"crewCut",amount:4});
 const before=e.hp, oil=b.energy; a(ramCompanion(p,b,e,[]));
 a.equal(e.hp,before-6);a.equal(other.hp,otherHP);a.equal(e.brine,1);a.equal(b.energy,oil);
 a.equal(intentBadge(e).text,"5"); a(!ramCompanion(p,b,other,[]));
}
{
 const x=trial("tide","siren");const {p,e,b}=x;
 e.intent={...ENEMY_LIBRARY.siren.moves.find(m=>m.interruptible)};
 darkStrike(x);a.equal(e.intent.hits,2); a(ramCompanion(p,b,e,[]));
 a.equal(intentBadge(e).text,"2+6");b.vulnerable=0;
 const hp=p.hp;runEnemyTurn(p,b,[]);a.equal(p.hp,hp-8);
}
{
 const x=trial("tide","hermit");const {p,e,b}=x;
 e.intent={...ENEMY_LIBRARY.hermit.moves.find(m=>m.interruptible)};
 darkStrike(x); b.turn++; a.equal(ramPreview(e,b),null);
 a(ramCompanion(p,b,e,[]));a.equal(e.brine,2);a.equal(e.intent.value,9);
}
{
 const x=trial("tide","guppy");const {p,e,b}=x;
 e.intent={kind:"attack",value:7,label:"Nibble"};
 a.equal(parleyStatus(b,e).limit,25);a.equal(parleyStatus(b,e).cost,2);
 a(!parleyOffers(p,b,e).length);
 b.pactMarks.add(e.uid);a.equal(parleyStatus(b,e).limit,40);a.equal(parleyStatus(b,e).cost,1);
 darkStrike(x);a.equal(ramPreview(e,b),null); const salt=e.brine;a(ramCompanion(p,b,e,[]));a.equal(e.brine,salt);
}
{
 const {p,e,b}=trial(null,"guppy",null);
 e.hp=7;b.light=5; b.hand=[makeCard("lampStrike")];
 a(playCard(p,b,b.hand[0],e,[]));a(b.won);a(!b.companion);
}
console.log("PASS lamp vs tide, same-target same-turn salt, one action, multi-hit preview/settlement, parley thresholds and viable fight without a companion");
