import { makeRng, makeCard, shuffleInPlace } from "./cards.js";
export const EXP_VERSION=1;
export const LANE={L:1,C:2,R:4};
export const copy=(zh,en)=>({zh,en});
export const CABINS=[
 {name:copy("拾灯舱","Wick Vault"), guardian:"guppy", lanes:[
 [["battle","漏水廊","Leaking Hall"],["repair","修理台","Repair Bench"]],
 [["battle","短路井","Shorted Well"],["battle","灯路考验","Lens Trial"],["circuit","发电箱","Generator"]],
 [["battle","沉船门","Wreck Door"],["rest","整备站","Resupply"],["elite","守库房","Vault Keeper"],["relic","油灯仓","Lamp Cache"]]]},
 {name:copy("沉管舱","Drowned Pipes"),guardian:"squid",lanes:[
 [["battle","密封廊","Seal Hall"],["clinic","换气室","Air Pocket"]],
 [["battle","回声井","Echo Well"],["meme","失声唱片室","Sealed Recording"],["tune","折光台","Refraction Bench"]],
 [["battle","甲壳走廊","Shell Hall"],["rest","补给站","Supply Station"],["elite","寄居骑士","Hermit Knight","hermit"],["relic","潮契库","Tide Cache"]]]},
 {name:copy("塔心舱","Lantern Heart"),guardian:"maw",lanes:[
 [["battle","浮梯","Floating Stair"],["air","最后气室","Last Air Pocket"]],
 [["battle","游灯室","Wandering Lamps"],["battle","明暗回廊","Gloam Hall"],["lamp","灯室","Lantern Chamber"]],
 [["battle","沉钟台","Bell Landing"],["rest","短休","Brief Rest"],["elite","溺亡塞壬","Drowned Siren","siren"],["forge","沉钟工坊","Bell Forge"]]]}
];
export const EXP_KEEPERS=[
 {id:"lamplighter",card:"keeperMirror",name:copy("提灯人","Lamplighter"),tag:copy("抢先点亮","Bright opener"),
  trait:copy("每战开场 +2 灯火；每回合第二张亮牌再添 1 点。双芯镜暗面能把光窗掉头。","+2 opening Light; +1 after your second light card each turn. The Mirror can flip the window.")},
 {id:"tidehunter",card:"keeperPact",name:copy("逐潮者","Tidehunter"),tag:copy("暗面防反","Dark counterplay"),
  trait:copy("每回合首张暗攻得 3 格挡。用退潮契暗面设招降标记，扩大招安窗口。","First dark Attack each turn grants 3 Block. The dark Ebb Pact makes foes easier to recruit.")},
 {id:"bellwright",card:"keeperSwing",name:copy("修钟匠","Bellwright"),tag:copy("调灯回油","Dial for Oil"),
  trait:copy("每成功拨灯两次返 1 油。逆摆可以返油或再拨一次，适合反复换站位。","Every second successful dial refunds 1 Oil. Counterweight refunds Oil or adds a dial.")}
];
export const keeperSpec=id=>EXP_KEEPERS.find(k=>k.id===id)||null;
const pool=[
 [["focusBeam","doubleTap"],["barnacleShell","kelpWrap"],["deepBreath","gaffHook"],["prismLens","lampOil"]],
 [["brineSplash","saltDart"],["darkThorns","oilSlick"],["deepBreath","secondWind"],["trimValve","saltWard"]]
];
export function stream(seed,label){
 let h=(2166136261^(Number(seed)>>>0))>>>0;
 for(const ch of label){h^=ch.charCodeAt(0);h=Math.imul(h,16777619);}
 return makeRng(h>>>0||1);
}
export function offers(seed){
 return pool.map((bins,j)=>{const rng=stream(seed,"start"+j);return bins.map(bin=>bin[Math.floor(rng()*bin.length)]);});
}
export function randomExpFlex(seed){
 const index=Math.floor(stream(seed,"start-archetype")()*pool.length);
 return offers(seed)[index];
}
export function expDeck(flex,keeper){
 const role=keeperSpec(keeper);
 return ["lampStrike","lampStrike","lampStrike","tideGuard","tideGuard","tideGuard",...flex,...(role?[role.card]:[])]
   .map((id,i)=>Object.assign(makeCard(id),{expId:"start-"+i}));
}
export function expOpening(pile,rng){
 const a=pile.findIndex(c=>c.id==="lampStrike");
 if(a<0)return;
 const [attack]=pile.splice(a,1),b=pile.findIndex(c=>c.id==="tideGuard");
 if(b<0){pile.splice(a,0,attack);return;}
 const [guard]=pile.splice(b,1);
 const special=pile.findIndex(c=>EXP_KEEPERS.some(k=>k.card===c.id));
 const starter=special>=0?pile.splice(special,1):[];
 const first=[attack,guard,...starter,...pile.splice(-3+starter.length)];pile.push(...shuffleInPlace(first,rng));
}
const TYPE={hub:"rest",gate:"rest",exit:"battle",repair:"rest",clinic:"rest",air:"rest",relic:"treasure",
 circuit:"treasure",tune:"rest",forge:"rest",lamp:"rest",meme:"mystery"};
export function newExpMap(seed){
 const floors=Array.from({length:15},()=>[]),nodes=new Map();
 const add=(a,id,k,name,depth,x,y,branch=null,eliteId=null)=>{
  const node={id:"e"+(a+1)+id,cabin:a+1,floor:a*5+depth,slot:0,x,y,branch,eliteId,
    expKind:k,type:k==="exit"&&a===2?"boss":TYPE[k]||k,name, next:[]};
  nodes.set(node.id,node);floors[node.floor].push(node);return node;
 };
 for(let a=0;a<3;a++){
  const spec=CABINS[a];
  add(a,"H","hub",copy("中央井","Central Shaft"),0,50,89);
  add(a,"G","gate",copy("下潜闸","Dive Gate"),3,50,21);
  add(a,"U","exit",copy(a===2?"噬月巨口":"守门战",a===2?"The Maw":"Gatekeeper"),4,50,6,null,spec.guardian);
  for(let j=0;j<3;j++){
   const lane="LCR"[j],list=spec.lanes[j];
   list.forEach(([base,zh,en,enemy],i)=>{
    const kind=base==="meme"&&stream(seed,"meme-slot")()<.25?"mystery":base;
    const node=add(a,lane+(i+1),kind,copy(zh,en),1+Math.floor(2*i/(list.length-1)),[18,50,82][j],73-i*39/(list.length-1),lane,enemy);
    if(i===list.length-1)node.terminal=true;
   });
  }
 }
 return applyTideRoutes({floors,nodes,expVersion:EXP_VERSION},seed);
}
// Derive the directed chart from stable room IDs. Reapplying migrates older expedition saves
// without touching rooms, offers, current location, inventory, or the cleared-room set.
export function applyTideRoutes(map,seed){
 const routes=[
  ["H","L1"],["H","C1"],["H","R1"],
  ["L1","L2"],["L1","C2",{pivot:"build"}],
  ["C1","C2"],
  ["R1","R2"],["R1","C2",{pivot:"build"}],
  ["C2","L2",{pivot:"repair"}],["C2","C3"],["C2","R3",{pivot:"raid"}],
  ["R2","C3",{pivot:"build"}],["R2","R3"],
  ["L2","G",{gate:true}],["C3","G",{gate:true}],["R3","R4"],["R4","G",{gate:true}],
  ["C3","R3",{pivot:"salvage",gold:10}],["G","U",{gate:true}]
 ];
 for(const n of map.nodes.values()){
  n.next=[];
  if(n.expKind==="gate")n.name=copy("下潜闸","Dive Gate");
  if(/^e[123]R3$/.test(n.id)){n.haulJob=true;n.haulGuardName??=n.name;n.name=copy("吊索打捞","Winch Salvage");}
 }
 const edges=[];
 function link(from,to,flags){
  if(!map.nodes.has(from)||!map.nodes.has(to))return;
  edges.push({from,to,...flags});
  map.nodes.get(from).next.push(to);
 }
 for(let i=1;i<=3;i++){
  const k="e"+i;
  routes.forEach(([a,b,flags])=>link(k+a,k+b,flags));
  const drift=stream(seed,"tide-junction-"+i)()<.5;
  link(k+"C1",k+(drift?"L2":"R2"),{pivot:drift?"repair":"rest"});
  if(i===1)link(k+"L2",k+"C3",{pivot:"resupply",gold:15});
  if(i<3)link(k+"U","e"+(i+1)+"H",{transition:true});
 }
 map.edges=edges;
 return map;
}
export const AIR_MAX=6;
export function applyFloodRoutes(map,seed){
 const edges=[];
 for(const n of map.nodes.values())n.next=[];
 const add=(from,to,attrs={})=>{
  if(!map.nodes.has(from)||!map.nodes.has(to)||edges.some(e=>e.from===from&&e.to===to))return;
  const edge={from,to,...attrs};edges.push(edge);map.nodes.get(from).next.push(to);
 };
 for(let c=1;c<=3;c++){
  const pre="e"+c;
  const ring=(a,b,attrs={})=>{add(pre+a,pre+b,{air:1,ring:true,...attrs});add(pre+b,pre+a,{air:1,ring:true,...attrs});};
  // A safe hub with three entrances, not three one-way lanes.
  for(const a of ["L1","C1","R1"])ring("H",a);
  const links=c===1?[["L1","L2"],["L2","C2"],["C1","C2"],["C2","C3"],["R1","R2"],["R2","R3"],["R3","R4"],["R2","C3"]]:
    c===2?[["L1","L2"],["L2","R2"],["R1","R2"],["R2","R3"],["R3","R4"],["C1","C2"],["C2","C3"],["C3","R4"]]:
          [["L1","L2"],["R1","R2"],["R2","L2"],["R2","R3"],["R3","R4"],["C1","C2"],["C2","R2"],["C2","C3"]];
  for(const [a,b] of links)ring(a,b);
  const hatch=stream(seed,"flood-hatch-"+c)()<.5?["L1","C3"]:["C1","R4"];
  // An emergency shaft never enters the cache without passing the winch.
  if(hatch[1]==="R4")hatch[1]="R3";
  ring(...hatch,{air:2,shaft:true});
  for(const t of ["L2","C3","R4"])ring(t,"G",{gate:true,air:0});
  add(pre+"G",pre+"U",{gate:true,air:0});
  if(c<3){
    add(pre+"U","e"+(c+1)+"H",{transition:true,air:0});
    add(pre+"G","e"+(c+1)+"H",{transition:true,bypass:true,air:3});
  }
 }
 map.edges=edges;
 return map;
}
export function airReserve(exp){return Math.max(0,Math.min(AIR_MAX,Number.isInteger(exp.air)?exp.air:AIR_MAX));}
export function airEffects(exp,edge){
 const air=airReserve(exp),cost=exp.floodline?(edge.air||0):0;
 return {cost,airAfter:Math.max(0,air-cost),hpLoss:Math.max(0,cost-air)*2};
}
export const freshExp=()=>({version:EXP_VERSION,masks:[0,0,0],seals:[false,false,false],paid:[],offered:false,pollution:null,bossLight:null,bossBlock:0,
 firstCombat:true,crewStance:"lamp",nextId:0,trail:[]});
// Route intel is a real, one-use shortcut, not a bonus assigned on clicking a map label.
export function applyGuideRoute(map,exp,current){
 if(!exp.guide || exp.guideUsed || exp.ally!=="guppy" || !(exp.floodline?/^e1(?:[LCR]1|C2)$/:/^e1[LCR]1$/).test(current))return;
 const to="e1R3",node=map.nodes.get(current);
 if(!node||!map.nodes.has(to)||expEdge(map,current,to))return;
 map.edges.push({from:current,to,guide:true,pivot:"raid",air:0});
 node.next=[...new Set([...node.next,to])];
}
export function expEdge(map,from,to){return map.edges.find(e=>e.from===from&&e.to===to&&!e.closed);}
export function availability(map,exp,player,from,to){
 const e=expEdge(map,from,to);const dest=map.nodes.get(to);
 if(!e||!dest)return {ok:false,reason:"edge"};
 if(e.gate&&!exp.seals[dest.cabin-1])return {ok:false,reason:"seal"};
 if(e.guide&&exp.guideUsed)return {ok:false,reason:"used"};
 if(exp.floodline&&dest.id.endsWith("R4")&&!Number.isInteger(exp.haulByCabin?.[dest.cabin-1]))
   return {ok:false,reason:"winch",edge:e};
 const air=airEffects(exp,e);
 if(e.bypass&&(!exp.seals[map.nodes.get(from).cabin-1]||air.hpLoss))return {ok:false,reason:"air",edge:e,...air};
 if(e.gold&&!exp.paid.includes(from+">"+to)&&player.gold<e.gold)return {ok:false,reason:"gold"};
 return {ok:true,edge:e,...air};
}
export function moveExp(map,exp,player,from,to){
 const a=availability(map,exp,player,from,to);if(!a.ok)return a;
 const key=from+">"+to, dest=map.nodes.get(to);
 if(a.edge.gold&&!exp.paid.includes(key)){player.gold-=a.edge.gold;exp.paid.push(key);}
 if(exp.floodline){
  exp.air=a.airAfter;
  player.hp=Math.max(0,player.hp-a.hpLoss);
  if(a.edge.transition)exp.air=AIR_MAX;
 }
 if(a.edge.guide)exp.guideUsed=true;
 if(dest.branch)exp.masks[dest.cabin-1]|=LANE[dest.branch];
 (exp.trail??=[]).push(key);
 return a;
}
export function pollCard(seed,deck){
 const bag=deck.filter(c=>c.id==="lampStrike"||c.id==="tideGuard");
 if(!bag.length)return null;
 return bag[Math.floor(stream(seed,"voice-recording")()*bag.length)];
}
export function echoSuccessor(hand,uid){
 const ix=hand.findIndex(c=>c.uid===uid);
 return ix<0||hand.length<2?null:hand[(ix+1)%hand.length].uid;
}

// Store only aggregate counts from the last three victories, never input logs.
export function rememberTactics(exp,room,counts){
 if(!room||!counts)return;
 const seen=exp.recordedCombats??=[];
 if(seen.includes(room))return;
 seen.push(room);
 const row=Object.fromEntries(["bright","dark","guard"].map(k=>[k,Math.max(0,Math.min(99,counts[k]||0))]));
 exp.tactics=[...(exp.tactics||[]),row].slice(-3);
}
export function tacticCounter(rows){
 const scores={bright:0,dark:0,guard:0};
 for(const row of (rows||[]).slice(-3)){
  const order=Object.keys(scores).sort((a,b)=>(row[b]||0)-(row[a]||0));
  const top=row[order[0]]||0, second=row[order[1]]||0;
  if(top>=2&&top>second&&top/(top+second+(row[order[2]]||0))>=.55)scores[order[0]]++;
 }
 return Object.keys(scores).find(k=>scores[k]>=2)||null;
}

// The breach is fixed when leaving the first fight of a cabin, before a route is picked.
export function applyRouteIncidents(map,exp,seed,current){
 const table=exp.incidents??={};
 const node=map.nodes.get(current);
 if(node&&/^[e][123][LCR]1$/.test(current)&&!Object.prototype.hasOwnProperty.call(table,node.cabin)){
  table[node.cabin]=stream(seed,"breach-"+current)()<.42?{source:current}:null;
 }
 for(const incident of Object.values(table)){
  if(!incident)continue;
  const from=incident.source,n=map.nodes.get(from);
  if(!n)continue;
  const prefix=from.slice(0,2);
  const pairs=from.endsWith("C1")?[["L2","repair"],["C3","build","C2"]]:
   from.endsWith("L1")?[["C2","build"],["R2","rest","R1"]]:
   [["C2","build"],["R3","raid","R2"]];
  const old=map.edges.filter(e=>e.from===from&&!e.incident&&!e.closed);
  for(const edge of old) edge.closed=true;
  for(const [dest,pivot,skip] of pairs){
   const to=prefix+dest;
   if(!map.edges.some(e=>e.from===from&&e.to===to&&e.incident))
    map.edges.push({from,to,incident:true,pivot,...(skip?{skip:prefix+skip}:{})});
  }
  n.next=pairs.map(([dest])=>prefix+dest);
 }
 return node&&table[node.cabin]?.source===current?table[node.cabin]:null;
}

// Prototype scoring: take the richest finished route in each cabin, never sum
// multiple terminals. The deeper cabins pay more, but nothing is secured mid-run.
export function haulCargo(cabin,pulls) {
 if(![1,2,3].includes(cabin)||!Number.isInteger(pulls)||pulls<0||pulls>3)return 0;
 return (pulls<=1?2:pulls+1)*cabin;
}
export function pullWinch(b){
 const h=b.haul;
 if(!h||h.pulls>=3||h.lastTurn===b.turn||b.busy||b.over||b.energy<1)return false;
 b.energy--;h.pulls++;h.lastTurn=b.turn;
 return true;
}
export function canLeaveWinch(b) {
 const h=b.haul;
 return Boolean(h&&h.pulls&&b.turn>h.lastTurn&&!b.busy&&!b.over&&b.enemies.some(e=>e.hp>0));
}
export function leaveWinch(b){
 if(!canLeaveWinch(b))return false;
 const h=b.haul;
 h.escaped=true;b.over=true;b.won=true;
 return true;
}
export function salvageValue(node,exp) {
 if(!node?.terminal || ![1,2,3].includes(node.cabin))return 0;
 if(node.branch==="R")return haulCargo(node.cabin,exp?.haulByCabin?.[node.cabin-1]??0);
 return (node.branch==="C"?2:1)*node.cabin;
}
export function carriedSalvage(exp) {
 return [0,1,2].reduce((sum,i)=>sum+(Number.isFinite(exp?.salvage?.[i])?exp.salvage[i]:0),0);
}
export function recoverSalvage(exp,node) {
 const value=salvageValue(node,exp);
 if(!value||exp.extractionResult)return 0;
 const bag=(exp.salvage??=[0,0,0]);
 const before=bag[node.cabin-1]||0;
 bag[node.cabin-1]=Math.max(before,value);
 return bag[node.cabin-1]-before;
}
export const INTEL_COST=2, INTEL_CAP=12;
export function intelBalance(record){
 return Math.max(0,Math.min(INTEL_CAP,Number.isInteger(record?.intelBank)?record.intelBank:0));
}
export function saveHaul(record,outcome,earnIntel){
 const bank=intelBalance(record);
 const increase=earnIntel&&(outcome.outcome==="cleared"||outcome.outcome==="extracted")?
  Math.max(0,Math.min(INTEL_CAP-bank,outcome.secured)):0;
 return {...record,best:Math.max(Number(record.best)||0,outcome.secured),
  last:{...outcome,intelEarned:increase},intelBank:bank+increase};
}
export function buyRouteIntel(record,runId){
 if(!runId||record.intelRun===runId||intelBalance(record)<INTEL_COST)return null;
 return {...record,intelBank:intelBalance(record)-INTEL_COST,intelRun:runId};
}
export function extractionOffer(exp,node,cleared,hp) {
 if(!exp||exp.extractionResult||!node||!cleared||!(hp>0)||node.expKind!=="exit"||![1,2].includes(node.cabin))return null;
 const held=carriedSalvage(exp);
 if(!held)return null;
 return {cabin:node.cabin,held,maxNext:(node.cabin+1)*4};
}
export function expeditionOutcome(exp,outcome,node,seed,hp) {
 if(!exp||exp.extractionResult)return null;
 const cabin=node?.cabin||1;
 if(outcome==="extracted"&&!extractionOffer(exp,node,true,hp))return null;
 if(outcome==="cleared"&&(node?.expKind!=="exit"||cabin!==3||!(hp>0)))return null;
 if(outcome==="lost"&&hp>0)return null;
 if(!["extracted","cleared","lost"].includes(outcome))return null;
 const held=carriedSalvage(exp);
 return exp.extractionResult={outcome,cabin,seed,held,secured:outcome==="lost"?0:held};
}
