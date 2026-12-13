import fs from "node:fs";import vm from "node:vm";import a from "node:assert/strict";
const html=fs.readFileSync(new URL("./Lanternfall-三舱远征.html",import.meta.url),"utf8");
const body=html.match(/<script>([\s\S]*?)<\/script>/)[1];
class El{
 constructor(){this.hidden=false;this.style={};this.dataset={};this.children=[];this.handlers={};this.v="";this.textContent="";this.tags=new Set();
 this.classList={add:(...x)=>x.forEach(k=>this.tags.add(k)),remove:(...x)=>x.forEach(k=>this.tags.delete(k)),contains:x=>this.tags.has(x),toggle:(k,on)=>{if(on??!this.tags.has(k))this.tags.add(k);else this.tags.delete(k);}};}
 set innerHTML(x){this.v=x;this.children=[];}get innerHTML(){return this.v;}
 addEventListener(k,f){this.handlers[k]=f;}append(...c){this.children.push(...c);}
 appendChild(c){this.children.push(c);return c;}replaceChildren(){this.children=[];}
 className="";setAttribute(){} querySelector(){return new El();}remove(){}closest(){return null;}
}
const store=new Map();
function boot(seed){
 const els=new Map(),doc={body:new El(),documentElement:new El(),createElement:()=>new El(),createElementNS:()=>new El(),querySelector:()=>new El(),querySelectorAll:()=>[],
  getElementById:id=>{if(!els.has(id)){const n=new El();if(id==="overlay")n.tags.add("hidden");els.set(id,n);}return els.get(id);},addEventListener(){}};
 const storage={getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
 const window={location:{search:"?seed="+seed},innerWidth:740,innerHeight:360,addEventListener(){}};
 const ctx=vm.createContext({document:doc,window,localStorage:storage,sessionStorage:storage,URLSearchParams,setTimeout:()=>0,clearTimeout(){},console});
 const suffix="return {};\n})();";
 const i=body.lastIndexOf(suffix);
 a(i>0);
 vm.runInContext(body.slice(0,i)+'window.qa={state,enterRoom,renderMap,showReward,renderExpRoom,newRun,continueRun,EXP_KEY,RUN_KEY,openExpStart,expTitle};'+body.slice(i),ctx);
 return {q:window.qa,get:doc.getElementById,els};
}
const plain=(x)=>JSON.parse(JSON.stringify(x));
function selectBtn(room,i=0){const option=room.get("room-options").children[i];a(option,"missing room option");option.handlers.click();}
const g=boot(777),q=g.q;
g.get("exp-title").children[0].handlers.click();a.equal(g.get("exp-deck-choices").children.length,2);
g.get("exp-deck-choices").children[0].handlers.click();a.equal(q.state.currentRoomId,"e1H");a.equal(q.state.player.deck.length,10);
function move(id,p=q){p.enterRoom(p.state.map.nodes.get(id));a.equal(p.state.currentRoomId,id);}
function won(p=q){
 const b=p.state.battle;a(b);b.enemies.forEach(e=>e.hp=0);b.won=true;b.over=true;p.showReward();
 if(p.state.screen==="reward")p.renderMap();
}
move("e1L1");a(q.state.battle.hand.some(c=>c.id==="lampStrike"));a(q.state.battle.hand.some(c=>c.id==="tideGuard"));won();
move("e1L2");q.state.player.hp-=10;selectBtn(g,1);a.equal(q.state.exp.seals[0],true);const hp=q.state.player.hp;
move("e1L1");move("e1L2");a.equal(q.state.player.hp,hp);a.equal(q.state.screen,"map");
move("e1G");move("e1U");won();move("e2H");move("e2C1");won();move("e2C2");
a.equal(q.state.map.nodes.get("e2C2").expKind,"meme","fixture uses recording seed");
const originalId=q.state.roomData.echoId;a(originalId);
const res=boot(777);res.q.continueRun(res.q.EXP_KEY);a.equal(res.q.state.roomData.echoId,originalId);
selectBtn(res,1);a.equal(res.q.state.exp.pollution,originalId);
move("e2C1",res.q);a.equal(res.q.state.exp.pollution,originalId);
move("e2C2",res.q);move("e2C3",res.q);selectBtn(res,res.get("room-options").children.length-1);
move("e2G",res.q);move("e2U",res.q);
a.equal(res.q.state.battle.echo.uid,res.q.state.player.deck.find(x=>x.expId===originalId).uid);
a.equal(res.q.state.exp.pollution,null);won(res.q);
move("e3H",res.q);move("e3L1",res.q);won(res.q);move("e3L2",res.q);
selectBtn(res,1);move("e3G",res.q);move("e3U",res.q);a.equal(res.q.state.battle.block,6);
won(res.q);a.equal(res.q.state.screen,"end");a.equal(store.has(res.q.EXP_KEY),false);
a.equal(store.has(res.q.RUN_KEY),false);
console.log("PASS bundled title, expedition selection, room and rewards, reload same echo, carry to next combat, three cabin transitions, final end and separate save key");
