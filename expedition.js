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
export function expDeck(flex){
 return ["lampStrike","lampStrike","lampStrike","tideGuard","tideGuard","tideGuard",...flex]
   .map((id,i)=>Object.assign(makeCard(id),{expId:"start-"+i}));
}
export function expOpening(pile,rng){
 const a=pile.findIndex(c=>c.id==="lampStrike");
 if(a<0)return;
 const [attack]=pile.splice(a,1),b=pile.findIndex(c=>c.id==="tideGuard");
 if(b<0){pile.splice(a,0,attack);return;}
 const [guard]=pile.splice(b,1);
 const first=[attack,guard,...pile.splice(-3)];pile.push(...shuffleInPlace(first,rng));
}
const TYPE={hub:"rest",gate:"rest",exit:"battle",repair:"rest",clinic:"rest",air:"rest",relic:"treasure",
 circuit:"treasure",tune:"rest",forge:"rest",lamp:"rest",meme:"mystery"};
export function newExpMap(seed){
 const floors=Array.from({length:15},()=>[]),nodes=new Map(),edges=[];
 const add=(a,id,k,name,depth,x,y,branch=null,eliteId=null)=>{
  const node={id:"e"+(a+1)+id,cabin:a+1,floor:a*5+depth,slot:0,x,y,branch,eliteId,
    expKind:k,type:k==="exit"&&a===2?"boss":TYPE[k]||k,name, next:[]};
  nodes.set(node.id,node);floors[node.floor].push(node);return node;
 };
 const link=(a,b,options={})=>{edges.push({from:a.id,to:b.id,...options});a.next.push(b.id);};
 const pair=(a,b)=>{link(a,b);link(b,a);};
 const entries=[], exits=[];
 for(let a=0;a<3;a++){
  const spec=CABINS[a],h=add(a,"H","hub",copy("中央井","Central Shaft"),0,50,89),g=add(a,"G","gate",copy("上行闸","Upgate"),3,50,21),
        u=add(a,"U","exit",copy(a===2?"噬月巨口":"守门战",a===2?"The Maw":"Gatekeeper"),4,50,6,null,spec.guardian);
  entries.push(h);exits.push(u);const ends=[];
  for(let j=0;j<3;j++){
   const lane="LCR"[j],list=spec.lanes[j];let prev=h;
   list.forEach(([base,zh,en,enemy],i)=>{
    const kind=base==="meme"&&stream(seed,"meme-slot")()<.25?"mystery":base;
    const node=add(a,lane+(i+1),kind,copy(zh,en),1+Math.floor(2*i/(list.length-1)),[18,50,82][j],73- i*39/(list.length-1),lane,enemy);
    if(i===list.length-1){node.terminal=true;ends.push(node);link(node,g,{gate:true});}
    pair(prev,node);prev=node;
   });
  }
  if(a===0)link(ends[0],ends[1],{gold:15});
  link(g,h);link(g,u,{gate:true});
 }
 for(let i=0;i<2;i++)link(exits[i],entries[i+1],{transition:true});
 return {floors,nodes,edges,expVersion:EXP_VERSION};
}
export const freshExp=()=>({version:EXP_VERSION,masks:[0,0,0],seals:[false,false,false],paid:[],offered:false,pollution:null,bossLight:null,bossBlock:0,
 firstCombat:true,nextId:0});
export function expEdge(map,from,to){return map.edges.find(e=>e.from===from&&e.to===to);}
export function availability(map,exp,player,from,to){
 const e=expEdge(map,from,to);const dest=map.nodes.get(to);
 if(!e||!dest)return {ok:false,reason:"edge"};
 if(e.gate&&!exp.seals[dest.cabin-1])return {ok:false,reason:"seal"};
 if(dest.branch&&((exp.masks[dest.cabin-1]|LANE[dest.branch])===7))return {ok:false,reason:"branches"};
 if(e.gold&&!exp.paid.includes(from+">"+to)&&player.gold<e.gold)return {ok:false,reason:"gold"};
 return {ok:true,edge:e};
}
export function moveExp(map,exp,player,from,to){
 const a=availability(map,exp,player,from,to);if(!a.ok)return a;
 const key=from+">"+to, dest=map.nodes.get(to);
 if(a.edge.gold&&!exp.paid.includes(key)){player.gold-=a.edge.gold;exp.paid.push(key);}
 if(dest.branch)exp.masks[dest.cabin-1]|=LANE[dest.branch];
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
