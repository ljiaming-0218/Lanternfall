import a from "node:assert/strict";
import {intelBalance,saveHaul,buyRouteIntel} from "./expedition.js";
import {newBattle,runEnemyTurn,startPlayerTurn,playCard} from "./battle.js";
import {spawnEnemy,ENEMY_LIBRARY,intentBadge} from "./enemies.js";
import {makeCard,makeRng} from "./cards.js";
const extracted=n=>({outcome:"extracted",held:n,secured:n});
let record=saveHaul({},extracted(4),true);
a.equal(record.last.intelEarned,4);a.equal(intelBalance(record),4);
a.equal(record.best,4);
record=buyRouteIntel(record,"my-unique-sortie");
a.equal(intelBalance(record),2);
a.equal(buyRouteIntel(record,"my-unique-sortie"),null);
const lost=saveHaul(record,{outcome:"lost",held:9,secured:0},true);
a.equal(intelBalance(lost),2);a.equal(lost.intelRun,"my-unique-sortie");
a.equal(intelBalance(saveHaul(lost,extracted(14),true)),12);
a.equal(intelBalance(saveHaul({},extracted(3),false)),0);
a.equal(buyRouteIntel({}, "sortie"),null);

function battle(enable=true){
  const rng=makeRng(8),p={hp:64,maxHp:64,gold:99,relics:[],deck:[],baseEnergy:3},enemy=spawnEnemy("hermit",rng);
  enemy.hp=enemy.maxHp=160;enemy.scriptIdx=2;enemy.intent={...ENEMY_LIBRARY.hermit.moves[1]};
  const b=newBattle(p,[enemy],rng,{knightReads:enable});
  return {p,b,enemy};
}
function turn({p,b,enemy},type){
 b.light=type==="mix"?2:4;b.energy=3;startPlayerTurn(p,b,[]);
 b.hand=["lampStrike","lampStrike","tideGuard","tideGuard"].map(id=>makeCard(id));
 if(type==="mix"){
  a(playCard(p,b,b.hand[1],enemy,[]));a(playCard(p,b,b.hand[0],enemy,[]));
 }else{
  a(playCard(p,b,b.hand[0],enemy,[]));a(playCard(p,b,b.hand[0],enemy,[]));
 }
 const next=enemy.intent;
 const events=[];runEnemyTurn(p,b,events);
 return {next,events};
}
{
 const x=battle();turn(x,"bright");
 a(x.enemy.intent.interruptible);
 const played=turn(x,"bright");
 a.equal(played.next.label,"Lance charge");
 a.equal(x.enemy.intent.kind,"knightShade");a.equal(x.enemy.intent.value,3);
 a(played.events.some(e=>/提前|预告遮灯|telegraphs Shade/.test(e.text)));
 a.match(intentBadge(x.enemy).text,/−3/);
 x.b.light=2;x.b.energy=3;x.b.hand=["tideGuard","lampStrike"].map(id=>makeCard(id));
 a(playCard(x.p,x.b,x.b.hand[1],x.enemy,[]));a(x.enemy.intent.foiled);
 a.equal(intentBadge(x.enemy).text,"—");
 const old=x.b.light;
 runEnemyTurn(x.p,x.b,[]);a.equal(x.b.light,Math.max(0,old-2));
 turn(x,"bright");turn(x,"bright");a.notEqual(x.enemy.intent.kind,"knightShade");
}
{
 const x=battle();
 turn(x,"bright");turn(x,"mix");
 a.equal(x.enemy.intent.label,"War hymn");
 const normal=battle(false);turn(normal,"bright");turn(normal,"bright");
 a.equal(normal.enemy.intent.label,"War hymn");
}
{
 const x=battle();turn(x,"bright");turn(x,"bright");
 x.b.light=8;
 runEnemyTurn(x.p,x.b,[]);
 a.equal(x.b.light,3); // normal decay 2, then Shade 3
}
{
 const x=battle();
 x.enemy.scriptIdx=0;x.enemy.intent={...ENEMY_LIBRARY.hermit.moves[3]};
 turn(x,"bright");turn(x,"bright");
 a(x.enemy.intent.windupNext); // planned counter cannot consume windup
 turn(x,"mix");a(x.enemy.intent.interruptible);
 turn(x,"bright");a.equal(x.enemy.intent.kind,"knightShade");
}
console.log("PASS: intel balance/receipt/cap/loss; Knight adapts only after two bright rounds, can be foiled, preserves heavy cadence, and triggers once");
