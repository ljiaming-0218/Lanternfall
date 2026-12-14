import { gamePoint } from "./orientation.js";
// Topology-preserving projection, shared by the bundle and module build.
// Three embedded chambers with explicit one-way connectors, not decorative edges.
export const EXP_VIEW={width:1180,height:492};
export function expLayout(map){
 const points=new Map(),by=Array.from({length:3},()=>[]);
 for(const n of map.nodes.values()) by[n.cabin-1].push(n);
 const chambers=by.map((nodes,i)=>{
  const x=190+i*370,y=154+i*70;
  for(const [kind,dx] of [["hub",-149],["gate",103],["exit",168]]){
   const n=nodes.find(n=>n.expKind===kind);
   if(n) points.set(n.id,{x:x+dx,y,kind});
  }
  ["L","C","R"].forEach((lane,j)=>{
   const line=nodes.filter(n=>n.branch===lane).sort((a,b)=>a.id.localeCompare(b.id, "en", {numeric:true}));
   line.forEach((n,k)=>{
    const f=(k+1)/(line.length+1);
    let px=x-149+252*f,py=y;
    if(j!==1){
     px=x-23-126*Math.cos(Math.PI*f);
     py=y+(j===0?-1:1)*110*Math.sin(Math.PI*f);
    }
    points.set(n.id,{x:px,y:py,kind:n.expKind,branch:lane});
   });
  });
  return {x,y};
 });
 const edges=[],seen=new Set(),keys=new Set(map.edges.map(e=>e.from+">"+e.to));
 for(const edge of map.edges){
  if(edge.closed&&map.edges.some(e=>e.incident&&e.from===edge.from&&e.to===edge.to))continue;
  const key=edge.from+">"+edge.to, rev=edge.to+">"+edge.from;
  if(seen.has(key))continue;
  seen.add(key);
  const both=keys.has(rev); if(both)seen.add(rev);
  const a=points.get(edge.from),b=points.get(edge.to);
  if(!a||!b)continue;
  const reverse=a.kind==="gate"&&b.kind==="hub";
  let path="M"+a.x+","+a.y;
  if(reverse) path+=" C"+(a.x+43)+","+(a.y-173)+" "+(b.x-30)+","+(b.y-173)+" "+b.x+","+b.y;
  else if(edge.transition) path+=" C"+(a.x+23)+","+a.y+" "+(b.x-26)+","+b.y+" "+b.x+","+b.y;
  else if(edge.gate||edge.gold||a.y!==b.y){
   const m=(a.x+b.x)/2;
   path+=" C"+m+","+a.y+" "+m+","+b.y+" "+b.x+","+b.y;
  }else path+=" L"+b.x+","+b.y;
  edges.push({...edge,both,reverse,path});
 }
 return {points,chambers,edges};
}
export const DIVE_VIEW={width:880,height:672};
export function diveLayout(map){
 const points=new Map();
 const chambers=[{y:75,x:474},{y:272,x:473},{y:469,x:474}];
 const xs=[[[355,319],[451,467,440],[575,592,604,555]],[[319,293],[450,459,431],[601,628,658,560]],[[285,247],[426,451,420],[622,667,702,600]]];
 for(const n of map.nodes.values()){
  const i=n.cabin-1,{x,y}=chambers[i];
  let ax=x,ay=y;
  if(n.branch){
   const j="LCR".indexOf(n.branch),k=Number(n.id.slice(-1))-1;
   ax=xs[i][j][k];
   ay=y+[38,71,104,139][k]+(j===0&&k===1?13:0);
  }else if(n.expKind==="gate"){ax=x+26;ay=y+140;}
  else if(n.expKind==="exit"){ax=x+3;ay=y+170;}
  points.set(n.id,{x:ax,y:ay,kind:n.expKind});
 }
 const keys=new Set(map.edges.map(e=>e.from+">"+e.to)),seen=new Set(),edges=[];
 for(const edge of map.edges){
  const a=points.get(edge.from),b=points.get(edge.to);
  const k=edge.from+">"+edge.to,r=edge.to+">"+edge.from;
  if(!a||!b||seen.has(k))continue;
  const both=keys.has(r);seen.add(k);if(both)seen.add(r);
  const dy=(a.y+b.y)/2;
  const path=edge.bypass?`M${a.x},${a.y} C${a.x+90},${a.y-5} ${b.x+112},${b.y} ${b.x},${b.y}`:
    `M${a.x},${a.y} C${a.x},${dy} ${b.x},${dy} ${b.x},${b.y}`;
  edges.push({...edge,both,path});
 }
 return {points,chambers,edges};
}
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
export function expCamera(view=EXP_VIEW){
 const W=view.width,H=view.height;
 let w=W,h=H,fit=1,s=1,x=0,y=0;
 const bound=()=>{x=W*s<=w?(w-W*s)/2:clamp(x,w-W*s,0);y=H*s<=h?(h-H*s)/2:clamp(y,h-H*s,0);};
 return {
  size(a,b){w=a;h=b;fit=Math.min(w/W,h/H,1.12);this.reset();},
  reset(){s=fit;bound();},
  zoom(f,px=w/2,py=h/2){const next=clamp(s*f,fit,Math.max(1.9,fit*2));x=px-(px-x)*next/s;y=py-(py-y)*next/s;s=next;bound();},
  pan(dx,dy){x+=dx;y+=dy;bound();},
  focus(p){s=Math.max(fit,Math.min(1.6,w/350));x=w/2-p.x*s;y=h/2-p.y*s;bound();},
  read(){return {x,y,s,fit};}
 };
}
export function bindExpCamera(board,world,tools,current,view=EXP_VIEW){
 const cam=expCamera(view),points=new Map();let dragging=false,suppress=false;
 const render=()=>{
  const {x,y,s,fit}=cam.read();
  world.style.transform="translate("+x+"px,"+y+"px) scale("+s+")";
  world.classList.toggle("exp-mini",s<.57);
  board.classList.toggle("exp-zoomed",s>fit+.015);
 };
 const resize=()=>{
  const w=board.clientWidth,h=board.clientHeight;if(!w||!h)return;
  cam.size(w,h);render();
 };
 tools.minus.addEventListener("click",()=>{cam.zoom(1/1.3);render();});
 tools.plus.addEventListener("click",()=>{cam.zoom(1.3);render();});
 tools.reset.addEventListener("click",()=>{cam.reset();render();});
 tools.focus.addEventListener("click",()=>{cam.focus(current);render();});
 if(typeof ResizeObserver==="function"){
  const observer=new ResizeObserver(resize);observer.observe(board);
  board.expDispose=()=>observer.disconnect();
 }
 const pos=e=>{
  const r=board.getBoundingClientRect(),doc=board.ownerDocument;
  if(doc?.documentElement.dataset.sideways!=="1")return {x:e.clientX-r.left,y:e.clientY-r.top};
  const a=gamePoint(doc,e.clientX,e.clientY),b=gamePoint(doc,r.right,r.top);
  return {x:a.x-b.x,y:a.y-b.y};
 };
 const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 board.addEventListener("wheel",e=>{
  if(e.ctrlKey||e.deltaY!==0){e.preventDefault();const p=pos(e);cam.zoom(Math.exp(-Math.max(-150,Math.min(150,e.deltaY))*.003),p.x,p.y);render();}
 },{passive:false});
 board.addEventListener("pointerdown",e=>{
  if(e.pointerType==="mouse"&&e.button!==0)return;
  if(!points.size){dragging=false;suppress=false;}
  const p=pos(e);points.set(e.pointerId,{...p,start:p});
 });
 board.addEventListener("pointermove",e=>{
  if(!points.has(e.pointerId))return;
  const prev=points.get(e.pointerId),p=pos(e),other=[...points].find(([id])=>id!==e.pointerId)?.[1];
  if(other){
   dragging=suppress=true;
   const old=dist(prev,other),now=dist(p,other),cx=(prev.x+other.x)/2,cy=(prev.y+other.y)/2;
   if(old>4)cam.zoom(now/old,cx,cy);
   cam.pan((p.x-prev.x)/2,(p.y-prev.y)/2);
  }else if(dragging||dist(prev.start,p)>6){
   dragging=suppress=true;cam.pan(p.x-prev.x,p.y-prev.y);
  }
  if(dragging)board.setPointerCapture?.(e.pointerId);
  points.set(e.pointerId,{...p,start:prev.start});render();
 });
 for(const ev of ["pointerup","pointercancel"])board.addEventListener(ev,e=>points.delete(e.pointerId));
 board.addEventListener("lostpointercapture",e=>{if(e.target===board)points.delete(e.pointerId);});
 board.addEventListener("pointerleave",e=>{if(!dragging)points.delete(e.pointerId);});
 board.addEventListener("click",e=>{if(suppress&&e.detail!==0){e.preventDefault();e.stopImmediatePropagation();suppress=false;}},true);
 return resize;
}
