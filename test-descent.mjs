import a from "node:assert/strict";
import {EXP_VIEW,expLayout,expCamera,bindExpCamera} from "./expedition-view.js";
import {newExpMap} from "./expedition.js";
const map=newExpMap(777),{points,chambers,edges}=expLayout(map);
a.equal(points.size,36);
a.equal(new Set([...points.values()].map(p=>p.x+","+p.y)).size,36);
for(const p of points.values()){a(p.x>20&&p.x<EXP_VIEW.width-20);a(p.y>20&&p.y<EXP_VIEW.height-20);}
a(chambers.every((c,i)=>!i||c.y>chambers[i-1].y));
a.equal(edges.filter(x=>x.transition).length,2);
a.equal(edges.filter(x=>x.gold===15).length,1);
a.equal(edges.filter(x=>x.reverse).length,0);
a.equal(edges.filter(x=>x.gold===10).length,3);
const rendered=new Set(edges.flatMap(e=>e.both?[e.from+">"+e.to,e.to+">"+e.from]:[e.from+">"+e.to]));
a.deepEqual(rendered,new Set(map.edges.map(e=>e.from+">"+e.to)));
const cam=expCamera();
for(const [w,h] of [[1366,530],[390,320],[844,225]]){
 cam.size(w,h);
 const {x,y,s}=cam.read();
 a(x>=-1e-6&&y>=-1e-6&&x+EXP_VIEW.width*s<=w+1e-6&&y+EXP_VIEW.height*s<=h+1e-6);
 for (const id of ["e1H","e2H","e3U"]){
  const p=points.get(id);cam.focus(p);
  const {x,y,s}=cam.read();
  a(x+p.x*s>=0&&x+p.x*s<=w);a(y+p.y*s>=0&&y+p.y*s<=h);
 }
 cam.zoom(60);a(cam.read().s<=Math.max(1.9,cam.read().fit*2));
 cam.pan(-100000,-100000);
 a(Math.abs(cam.read().x-(w-EXP_VIEW.width*cam.read().s))<1e-6);
 cam.reset();a.equal(cam.read().s,s);
}
function element(){return {
 style:{},classes:new Set(),handlers:{},
 classList:{toggle(){}},
 addEventListener(k,f){this.handlers[k]=f;},
 getBoundingClientRect(){return {left:0,top:0};},
 setPointerCapture(){this.captured=true;}
};}
const board=element(),world=element(),controls=Object.fromEntries(["minus","plus","reset","focus"].map(k=>[k,element()]));
Object.assign(board,{clientWidth:390,clientHeight:320});
const resize=bindExpCamera(board,world,controls,points.get("e3U"));resize();
const read=()=>Number(world.style.transform.match(/scale\((.+)\)/)[1]);
const initial=read();controls.plus.handlers.click();a(read()>initial);
controls.reset.handlers.click();a.equal(read(),initial);
controls.focus.handlers.click();a(read()>initial);controls.reset.handlers.click();
const event=(pointerId,clientX,clientY)=>({pointerId,clientX,clientY,pointerType:"touch"});
board.handlers.pointerdown(event(1,125,100));board.handlers.pointerdown(event(2,180,100));
board.handlers.pointermove(event(2,225,100));a(read()>initial);a(board.captured);
const before=read();board.handlers.lostpointercapture({pointerId:2,target:element()});
board.handlers.pointermove(event(2,265,100));a(read()>before);
board.handlers.pointerup(event(2,225,100));board.handlers.pointerup(event(1,125,100));
let suppressed=false;board.handlers.click({detail:1,preventDefault(){suppressed=true;},stopImmediatePropagation(){}});a(suppressed);
controls.reset.handlers.click();a.equal(read(),initial);
console.log("PASS 36 projected rooms, exact source topology, two transitions, three paid salvage routes, fit/zoom/focus/pinch in desktop and mobile dimensions");
