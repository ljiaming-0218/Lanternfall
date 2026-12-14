import assert from 'node:assert/strict';
import { newExpMap, availability, moveExp, freshExp, offers, randomExpFlex, expDeck, expOpening, stream, pollCard } from './expedition.js';
import { cardDef, makeCard, makeRng, draftChoices } from './cards.js';
import { newBattle, isDarkCard, expeditionPreview, startPlayerTurn, playCard, runEnemyTurn, drawCards } from './battle.js';
import { spawnEnemy } from './enemies.js';
let n=0;
const test=(title,go)=>{go();console.log('PASS',title);n++};
const G=newExpMap(123);
test("full graph has 3 cabins, each with 2/3/4 rooms",()=>{
 assert.equal(G.nodes.size,36);assert.equal(G.floors.length,15);
 for(let i=1;i<=3;i++){
  for(const [j,k] of [['L',2],['C',3],['R',4]])assert.equal([...G.nodes.values()].filter(x=>x.cabin===i&&x.branch===j).length,k);
  for(const [j,k] of [['L',2],['C',3],['R',4]]){
   const exp=freshExp(),p={gold:0},pre='e'+i;
   let last=pre+'H'; for(let l=1;l<=k;l++){const cur=pre+j+l;assert(moveExp(G,exp,p,last,cur).ok);last=cur;}
   assert.equal(availability(G,exp,p,last,pre+'G').reason,"seal");
   exp.seals[i-1]=true;assert(moveExp(G,exp,p,last,pre+'G').ok);assert(moveExp(G,exp,p,pre+'G',pre+'U').ok);
  }
 }
});
test("pay once; denied moves are inert; backward routes are closed",()=>{
 const p={gold:14},e=freshExp();moveExp(G,e,p,"e1H","e1L1");
 assert.equal(moveExp(G,e,p,"e1L2","e1C3").reason,"gold");assert.equal(p.gold,14);assert.equal(e.masks[0],1);
 p.gold=15;assert(moveExp(G,e,p,"e1L2","e1C3").ok);assert.equal(p.gold,0);assert(moveExp(G,e,p,"e1L2","e1C3").ok);assert.equal(p.gold,0);
 assert.equal(moveExp(G,e,p,"e1C3","e1L2").reason,"edge");
 assert(!availability(G,e,p,"e2H","e1U").ok);
});
test("1,000 seeds: deterministic offers, existing cards, 10-card decks, opening attack/block",()=>{
 for(let s=1;s<=1000;s++){
  assert.deepEqual(offers(s),offers(s));
  for(const offer of offers(s)){
   const deck=expDeck(offer);assert.equal(deck.length,10);
   assert.equal(new Set(deck.map(x=>x.expId)).size,10);
   deck.forEach(c=>assert(cardDef(c).type));expOpening(deck,stream(s,"opener"));const h=deck.slice(-5);
   assert(h.some(c=>c.id==="lampStrike"));assert(h.some(c=>c.id==="tideGuard"));
  }
 }
});
test("auto-deal picks both archetypes without player input and replays from seed",()=>{
 const picks=new Set(),archetypes=new Set();
 for(let seed=1;seed<=1000;seed++){
  const flex=randomExpFlex(seed),variants=offers(seed);
  assert.deepEqual(flex,randomExpFlex(seed));
  const i=variants.findIndex(v=>v.join(",")===flex.join(","));
  assert(i>=0);archetypes.add(i);picks.add(flex.join(","));
  assert.equal(expDeck(flex).length,10);
 }
 assert.equal(archetypes.size,2);assert(picks.size>=16);
});
test("pollution deterministically marks a physical basic card",()=>{
 const d=expDeck(offers(23)[0]);const m=pollCard(23,d);
 assert(pollCard(23,d)===m);assert(m.expId&&["lampStrike","tideGuard"].includes(m.id));
});
function f(ids,mark=-1,light=5){
 const rng=makeRng(82),deck=ids.map(id=>makeCard(id));const p={hp:64,maxHp:64,baseEnergy:3,relics:[],deck};
 const e=spawnEnemy("guppy",rng);e.hp=e.maxHp=99;e.intent={kind:"guard",value:0,label:"Puffs up"};
 const b=newBattle(p,[e],rng,{echoUid:deck[mark]?.uid});b.hand=[...deck];b.drawPile=[];b.energy=12;b.light=light;
 return {deck,p,b,e,play(c){const out=[];assert(playCard(p,b,c,e,out));return out;}};
}
test("light echo clears without bonus",()=>{const x=f(["tideGuard","tideGuard"],0);x.play(x.deck[0]);assert.equal(x.b.echo,null);assert.equal(x.b.energy,11);});
test("dark echo wraps from right to original left, reward once",()=>{
 const x=f(["tideGuard","tideGuard","tideGuard","tideGuard","tideGuard"],4);
 assert(expeditionPreview(x.b,x.deck[4]).includes("1"));
 x.play(x.deck[4]);assert.equal(x.b.echo.uid,x.deck[0].uid);assert.equal(x.b.energy,12);assert(x.b.echo.reward);
 const hold=x.b.echo.uid;x.b.lightFromRight=true;x.b.light=2;
 x.play(x.deck[0]);assert.equal(x.b.energy,11);assert.equal(x.b.echo.uid,hold);
});
test("echo waits for next draw when no recipient; not duplicated",()=>{
 const x=f(["tideGuard"],0,2);x.b.lightFromRight=false;
 // A single genuine hand card is always lit at any brightness; deliberately move mark to wait state to test draw binding.
 x.b.echo={uid:null,wait:true,movedTurn:1,reward:true};
 const c=makeCard("lampStrike");x.b.drawPile.push(c);drawCards(x.b,1,[]);
 assert.equal(x.b.echo.uid,c.uid);assert(!x.b.echo.wait);
});
test("retained echo damages 2 through Block",()=>{const x=f(["tideGuard","tideGuard"],0);x.b.block=10;runEnemyTurn(x.p,x.b,[]);assert.equal(x.p.hp,62);assert.equal(x.b.block,10);});
test("circuit actually turns 3 oil into 4, and rightlight resets",()=>{
 const x=f(["expCircuit","tideGuard","expFilm","expLever"],-1,5);
 x.play(x.deck[0]);x.b.energy=3;
 x.play(x.deck[1]);assert.equal(x.b.energy,2);x.play(x.deck[2]);x.play(x.deck[3]);assert.equal(x.b.energy,4);
 assert.equal(x.b.expChain.hits,1);assert(x.b.lightFromRight);
 x.b.hand=Array.from({length:5},()=>makeCard("tideGuard"));assert(isDarkCard(x.b,x.b.hand[0]));
 startPlayerTurn(x.p,x.b,[]);assert(!x.b.lightFromRight);assert.equal(x.b.expChain.hits,0);assert.equal(x.b.energy,3);
});
test("only two refunds; third three-card chain pays no oil",()=>{
 const x=f(["expCircuit"],-1,8);x.play(x.deck[0]);x.b.energy=15;
 for(let i=0;i<9;i++){const c=makeCard("tideGuard");x.b.hand=[c];x.play(c);}
 assert.equal(x.b.expChain.hits,2);assert.equal(x.b.energy,10);
});
test("expedition-only cards never enter classic drafts",()=>{
 const r=makeRng(1);for(let i=0;i<400;i++)for(const c of draftChoices(r,3,i%2===0))assert(!cardDef(c).expeditionOnly);
});
console.log(n+" checks passed.");
