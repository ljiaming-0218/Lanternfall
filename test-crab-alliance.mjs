import a from "node:assert/strict";
import {newBattle, playCard, coverWithCrab, callCompanion, ramCompanion, ramPreview, damageKeeper, runEnemyTurn, startPlayerTurn, recruitEnemy} from "./battle.js";
import {ENEMY_LIBRARY, spawnEnemy, intentBadge} from "./enemies.js";
import {makeCard, makeRng} from "./cards.js";
function setup(enemyId="hermit",ally="crab",enabled=true) {
 const rng=makeRng(12), p={hp:64,maxHp:64,gold:99,relics:[],deck:[],baseEnergy:3};
 const enemy=spawnEnemy(enemyId,rng), other=spawnEnemy("guppy",rng);
 const b=newBattle(p,[enemy,other],rng,{companion:ally,crabCrew:enabled,companionStance:"lamp",allowParley:true,contractParley:true});
 b.energy=3;
 return {p,enemy,other,b};
}
const heavy=()=>({...ENEMY_LIBRARY.hermit.moves.find(m=>m.interruptible)});
function dark({p,b},e){
 b.light=2;b.hand=["tideGuard","lampStrike","tideGuard"].map(id=>makeCard(id));
 a(playCard(p,b,b.hand[1],e,[]));
}
{
 const {p,b,enemy,other}=setup(), h=enemy.hp, h2=other.hp;
 a(!callCompanion(p,b,[]));
 a(ramCompanion(p,b,enemy,[])); a.equal(enemy.hp,h-2);a.equal(other.hp,h2);a.equal(b.energy,3);
 a(!coverWithCrab(b,[]));a(!ramCompanion(p,b,other,[]));
 runEnemyTurn(p,b,[]);startPlayerTurn(p,b,[]);
 other.block=0;a(ramCompanion(p,b,other,[]));a.equal(other.hp,h2-2);
}
{
 const {p,b}=setup();b.block=3;a(coverWithCrab(b,[]));
 a.equal(damageKeeper(p,b,2,[],"tick"),0);a.equal(b.crabCrew.hp,10);
 a.equal(damageKeeper(p,b,3,[],"first"),0);a.equal(b.crabCrew.hp,8);
 a.equal(damageKeeper(p,b,9,[],"second"),7);a.equal(p.hp,57);
 b.turn++;startPlayerTurn(p,b,[]);a.equal(b.crabCrew.cover,0);
 b.crabCrew.hp=1;a(coverWithCrab(b,[]));damageKeeper(p,b,3,[],"hit");
 a.equal(b.crabCrew.hp,0);b.turn++;a(!coverWithCrab(b,[]));
 a.equal(setup().b.crabCrew.hp,10);
}
{
 const x=setup(),{p,b,enemy,other}=x;
 enemy.intent=heavy();other.intent=heavy();
 a.equal(ramPreview(enemy,b),null);dark(x,other);
 a.equal(ramPreview(enemy,b),null);a.equal(ramPreview(other,b)?.kind,"crabCrash");
 b.turn++;a.equal(ramPreview(other,b),null);dark(x,enemy);
 a.equal(enemy.intent.value,9);const hp=enemy.hp;
 a(ramCompanion(p,b,enemy,[]));a.equal(enemy.hp,hp-5);a.equal(enemy.brine,1);
 a.equal(intentBadge(enemy).text,"4");a.equal(enemy.intent.hits,1);
 other.hp=0;b.block=0;const before=p.hp;
 runEnemyTurn(p,b,[]);a.equal(p.hp,before-4);
 enemy.intent=heavy();dark(x,enemy);a.equal(ramPreview(enemy,b),null);
 const second=enemy.hp;a(ramCompanion(p,b,enemy,[]));a.equal(enemy.hp,second-2);
}
{
 const x=setup(),{p,b,enemy,other}=x;
 enemy.intent=heavy();dark(x,enemy);enemy.hp=4;other.hp=0;
 a(ramCompanion(p,b,enemy,[]));a(b.won&&b.crabCrew.crashUsed);
}
{
 const {p,b,other}=setup();other.hp=1;
 a(recruitEnemy(p,b,other,[],"contract"));a.equal(b.crabCrew,null);a(!callCompanion(p,b,[]));
 const old=setup("hermit","guppy");a.equal(old.b.crabCrew,null);a(callCompanion(old.p,old.b,[]));
 const legacy=setup("hermit","crab",false);a(callCompanion(legacy.p,legacy.b,[]));a.equal(legacy.b.block,7);
}
console.log("PASS: repeatable targeted pincer, alternative cover, retained HP, retreat, exact light-strike settlement, replacement, legacy companions");
