import a from "node:assert/strict";
import {newBattle,rotateHand,playCard,startPlayerTurn,expeditionPreview} from "./battle.js";
import {makeCard,makeRng} from "./cards.js";
import {spawnEnemy} from "./enemies.js";
import {EXP_KEEPERS,keeperSpec,randomExpFlex,expDeck} from "./expedition.js";
function battle(keeper,opts={}){
 const rng=makeRng(77);
 const deck=expDeck(randomExpFlex(777));
 const p={hp:64,maxHp:64,baseEnergy:3,relics:[],deck};
 const e=spawnEnemy("guppy",rng);e.hp=e.maxHp=99;e.block=0;
 const b=newBattle(p,[e],rng,{keeper,...opts});const events=[];
 startPlayerTurn(p,b,events);
 return {p,b,e,events};
}
a.deepEqual(EXP_KEEPERS.map(k=>keeperSpec(k.id).id),["lamplighter","tidehunter","bellwright"]);
a.equal(battle(null).b.light,5);
a.equal(battle("legacyUnknown").b.light,5);
a.equal(battle("lamplighter").b.light,7);
a.equal(battle("lamplighter",{startLight:9}).b.light,10);
a.deepEqual(battle("lamplighter").b.hand.map(c=>c.id),battle("tidehunter").b.hand.map(c=>c.id));
{
 const {p,b,e,events}=battle("tidehunter",{startLight:0});
 const hand=()=>b.hand=[makeCard("tideGuard"),makeCard("lampStrike"),makeCard("lampStrike")];
 hand();a(expeditionPreview(b,b.hand[1]));
 const card=b.hand[1];b.energy=0;
 a.equal(playCard(p,b,card,e,events),false);a.equal(b.keeperGuardTurn,0);
 b.energy=9;
 a(playCard(p,b,card,e,events));a.equal(b.block,3);
 b.light=0;a(playCard(p,b,b.hand[1],e,events));a.equal(b.block,3);
 b.turn++;startPlayerTurn(p,b,events);b.light=0;hand();
 a(playCard(p,b,b.hand[1],e,events));a.equal(b.block,3);
 b.turn++;startPlayerTurn(p,b,events);b.light=10;hand();
 a(playCard(p,b,b.hand[1],e,events));a.equal(b.block,0);
}
{
 const {p,b,events}=battle("bellwright");
 const draw=b.hand.slice();b.hand=b.hand.slice(0,1);
 a.equal(rotateHand(p,b,events),false);a.equal(b.counters.dials,0);
 b.hand=draw;
 a(rotateHand(p,b,events));a.equal(b.counters.dials,1);a.equal(b.energy,3);
 a.equal(rotateHand(p,b,events),false);a.equal(b.energy,3);
 b.turn++;b.hand=[];startPlayerTurn(p,b,events);
 a(rotateHand(p,b,events));a.equal(b.energy,4);
 a(rotateHand(battle("bellwright").b,[]));
}
console.log("PASS three isolated roles, seed-identical hands, start-light cap, dark attack once per turn, oil refund after every two successful dials");
