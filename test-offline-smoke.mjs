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
 vm.runInContext(body.slice(0,i)+'window.qa={state,enterRoom,renderMap,renderBattle,showReward,renderExpRoom,newRun,continueRun,EXP_KEY,RUN_KEY,openExpStart,expTitle};'+body.slice(i),ctx);
 return {q:window.qa,get:doc.getElementById,els};
}
const plain=(x)=>JSON.parse(JSON.stringify(x));
function selectBtn(room,i=0){const option=room.get("room-options").children[i];a(option,"missing room option");option.handlers.click();}
const g=boot(777),q=g.q;
g.get("exp-title").children[0].handlers.click();
const roles=g.get("exp-role-choices").children;
a.equal(roles.filter(r=>r.className.includes("exp-role-card")).length,3);
a.equal(store.has(q.EXP_KEY),false);
roles[1].handlers.click();
a.equal(q.state.exp.keeper,"tidehunter");
a.equal(q.state.screen,"map");a.equal(q.state.currentRoomId,"e1H");a.equal(q.state.player.deck.length,11);
a(q.state.player.deck.some(c=>c.id==="keeperPact"));
a.equal(g.els.has("exp-deck-choices"),false);
const initialDeck=q.state.player.deck.map(c=>c.expId+":"+c.id).join(",");
a.equal(g.get("btn-run-home").hidden,false);
g.get("btn-run-home").handlers.click();a.equal(q.state.screen,"title");
a.equal(g.get("btn-run-home").hidden,true);
a.equal(g.get("exp-title").children[1].className,"exp-title-secondary");
g.get("exp-title").children[0].handlers.click();a.equal(q.state.screen,"map");
a.equal(q.state.exp.keeper,"tidehunter");
a.equal(q.state.player.deck.map(c=>c.expId+":"+c.id).join(","),initialDeck);
const walk=(el)=>[el,...el.children.flatMap(walk)];
function move(id,p=q){
 const app=p===q?g:res;
 const pin=walk(app.get("exp-root")).find(b=>b.dataset.expRoom===id);
 a(pin,"room absent from full map: "+id);a(!pin.disabled,"intended route is disabled: "+id);
 pin.handlers.click();a.equal(p.state.currentRoomId,id);
}
const all=walk(g.get("exp-root")).filter(el=>el.dataset.expRoom);
a.equal(all.length,36);a.equal(all.filter(el=>!el.disabled).length,3);
a(all.find(el=>el.dataset.expRoom==="e3U").disabled);
function won(p=q){
 const b=p.state.battle;a(b);b.enemies.forEach(e=>e.hp=0);b.won=true;b.over=true;p.showReward();
 if(p.state.screen==="reward")p.renderMap();
}
move("e1L1");a.equal(q.state.battle.keeper,"tidehunter");a.equal(g.get("btn-run-home").hidden,true);
a(q.state.battle.hand.some(c=>c.id==="lampStrike"));a(q.state.battle.hand.some(c=>c.id==="tideGuard"));
a(q.state.battle.hand.some(c=>c.id==="keeperPact"));
const recruit=q.state.battle.enemies[0];recruit.hp=1;q.renderBattle();
const hire=g.get("exp-crew-actions").children.find(el=>el.className.includes("recruit"));
a(hire&&!hire.disabled);hire.handlers.click();
const dialogue=g.get("exp-parley");
const initialOil=q.state.battle.energy;dialogue.children.at(-1).handlers.click();a.equal(q.state.battle.energy,initialOil);a.equal(q.state.exp.ally,null);
hire.handlers.click();g.get("exp-parley").children[2].handlers.click();a.equal(q.state.exp.ally,recruit.id);a(recruit.recruited);won();
a.equal(JSON.parse(store.get(q.EXP_KEY)).exp.ally,recruit.id);
const fork=walk(g.get("exp-root")).find(el=>el.className==="exp-fork-choices");
a(fork&&fork.children.some(b=>b.textContent.includes("灯路考验")||b.textContent.includes("Lens Trial")));
move("e1C2");
const helper=g.get("exp-crew-actions").children[0];
a(helper&&!helper.disabled);helper.handlers.click();a(q.state.battle.companionUsed);won();
move("e1L2");q.state.player.hp-=10;selectBtn(g,1);a.equal(q.state.exp.seals[0],true);const hp=q.state.player.hp;
a(walk(g.get("exp-root")).find(b=>b.dataset.expRoom==="e1L1").disabled);a.equal(q.state.player.hp,hp);a.equal(q.state.screen,"map");
move("e1G");move("e1U");won();move("e2H");move("e2C1");won();move("e2C2");
a.equal(q.state.map.nodes.get("e2C2").expKind,"meme","fixture uses recording seed");
const originalId=q.state.roomData.echoId;a(originalId);
const res=boot(777);res.q.continueRun(res.q.EXP_KEY);a.equal(res.q.state.roomData.echoId,originalId);a.equal(res.q.state.exp.keeper,"tidehunter");a.equal(res.q.state.exp.ally,recruit.id);
selectBtn(res,1);a.equal(res.q.state.exp.pollution,originalId);
a(walk(res.get("exp-root")).find(b=>b.dataset.expRoom==="e2C1").disabled);
move("e2C3",res.q);selectBtn(res,res.get("room-options").children.length-1);
move("e2G",res.q);move("e2U",res.q);
a.equal(res.q.state.battle.echo.uid,res.q.state.player.deck.find(x=>x.expId===originalId).uid);
a.equal(res.q.state.exp.pollution,null);won(res.q);
move("e3H",res.q);move("e3L1",res.q);won(res.q);
a(walk(res.get("exp-root")).find(el=>el.className==="exp-breach"));
a(walk(res.get("exp-root")).find(el=>el.dataset.expRoom==="e3L2").disabled);
move("e3C2",res.q);won(res.q);move("e3L2",res.q);
selectBtn(res,1);move("e3G",res.q);move("e3U",res.q);a.equal(res.q.state.battle.block,6);
won(res.q);a.equal(res.q.state.screen,"end");a.equal(store.has(res.q.EXP_KEY),false);
a.equal(store.has(res.q.RUN_KEY),false);
const classic=boot(888), k=classic.q;
classic.get("btn-start").handlers.click();
a.equal(k.state.screen,"map");
a.equal(k.state.exp,null);
const classicMap=()=>classic.get("map-nodes").innerHTML;
const depths=()=>new Set([...classicMap().matchAll(/data-depth="(\d+)"/g)].map(m=>Number(m[1])));
a.equal(depths().size,15,"Classic shows all fifteen depths immediately");
const allRoomIds=()=>[...classicMap().matchAll(/data-room="([^"]+)"/g)].map(m=>m[1]);
a.equal(allRoomIds().length,k.state.map.nodes.size,"Future rooms render without being selectable");
const active=()=>[...classicMap().matchAll(/<button[^>]+data-room="([^"]+)"/g)].map(m=>m[1]);
a.deepEqual(active(),Array.from(k.state.map.floors[0],n=>n.id),"Only entry rooms can be entered");
const top=f=>Number(classicMap().match(new RegExp('data-depth="'+f+'"[^>]+top:([0-9.]+)%'))[1]);
a(top(1)<top(15),"Entrance is above the final boss");
classic.get("btn-classic-focus").handlers.click();
a.equal(depths().size,6,"Focus enlarges current cabin and its gate preview");
a.deepEqual(active(),Array.from(k.state.map.floors[0],n=>n.id),"Zoom never changes legality");
classic.get("btn-classic-full").handlers.click();
a.equal(depths().size,15);

a.equal(classic.get("btn-run-home").hidden,false);
const classicSeed=k.state.seed;
const classicDeck=k.state.player.deck.map(c=>c.id).join(",");
classic.get("btn-run-home").handlers.click();
a.equal(k.state.screen,"title");
a.equal(classic.get("btn-run-home").hidden,true);
a.equal(store.has(k.RUN_KEY),true);
a.equal(k.RUN_KEY,"lanternfall-run-v1");
const old=JSON.parse(store.get(k.RUN_KEY));delete old.exp;delete old.expEdges;
store.set(k.RUN_KEY,JSON.stringify(old));
const before=store.get(k.RUN_KEY);
classic.get("btn-start").handlers.click();
a.equal(k.state.screen,"title");a.equal(store.get(k.RUN_KEY),before);
classic.get("btn-continue").handlers.click();
a.equal(k.state.screen,"map");a.equal(k.state.seed,classicSeed);
a.equal(k.state.player.deck.map(c=>c.id).join(","),classicDeck);
console.log("PASS classic return, save/resume, restart confirmation, and save isolation.");
console.log("PASS bundled title, role selection, save and return, room and rewards, reload same echo, carry to next combat, three cabin transitions, final end and separate save key");
