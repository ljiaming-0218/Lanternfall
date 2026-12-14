import assert from "node:assert/strict";
import {gamePoint,installOrientation} from "./orientation.js";
function fixture(lock=null,fullscreen=true){
 const docEvents={},winEvents={},mediaEvents={},orientationEvents={},el={};
 const make=()=>{const attrs=new Set(),events={};return {attrs,events,hidden:false,addEventListener(k,cb){events[k]=cb;},classList:{toggle(k,v){if(v)attrs.add(k);else attrs.delete(k);}}};};
 const root={dataset:{}};
 const d={body:{clientHeight:390},documentElement:root,fullscreenEnabled:fullscreen,addEventListener(k,cb){docEvents[k]=cb;},
  getElementById(id){return el[id]??=make();},fullscreenElement:null};
 if(fullscreen){root.requestFullscreen=async()=>{d.fullscreenElement=root;docEvents.fullscreenchange?.();};
  d.exitFullscreen=async()=>{d.fullscreenElement=null;docEvents.fullscreenchange?.();};}
 const m={matches:false,addEventListener(k,cb){mediaEvents[k]=cb;}};
 const w={innerWidth:390,innerHeight:844,screen:{orientation:{lock,unlock(){},addEventListener(k,cb){orientationEvents[k]=cb;}}},
  setTimeout(cb){cb();},matchMedia(){return m;},addEventListener(k,cb){winEvents[k]=cb;}};
 installOrientation(w,d,x=>x);
 return {w,d,el,m,events:winEvents,mediaEvents};
}
{
 const f=fixture(async(mode)=>{assert.equal(mode,"landscape");f.m.matches=true;});const {d,el,m,mediaEvents}=f;
 assert.equal(d.documentElement.dataset.gameOrientation,"portrait");assert(!el["rotate-hint"].attrs.has("hidden"));
 await el["btn-landscape"].events.click();assert(d.fullscreenElement);assert(!el["btn-exit-landscape"].hidden);
 m.matches=true;mediaEvents.change();assert(el["rotate-hint"].attrs.has("hidden"));
 assert.equal(d.documentElement.dataset.gameOrientation,"landscape");
 d.fullscreenElement=null;
 m.matches=false;mediaEvents.change();assert.equal(d.documentElement.dataset.sideways,"1");
 await el["btn-exit-landscape"].events.click();assert.equal(d.fullscreenElement,null);
 m.matches=false;mediaEvents.change();assert(!el["rotate-hint"].attrs.has("hidden"));
}
for(const f of [fixture(),fixture(async()=>{throw Error("Not supported")}),fixture(async()=>{},false),fixture(async()=>{})]){
 await f.el["btn-landscape"].events.click();assert.equal(f.d.documentElement.dataset.sideways,"1");
 assert.deepEqual(gamePoint(f.d,100,220),{x:220,y:290});
 assert.equal(f.d.fullscreenElement,null);assert(f.el["rotate-hint"].attrs.has("hidden"));
 await f.el["btn-exit-landscape"].events.click();assert.equal(f.d.documentElement.dataset.sideways,"0");
 f.el["btn-rotate-dismiss"].events.click();assert(f.el["rotate-hint"].attrs.has("hidden"));
}
console.log("PASS portrait/landscape viewport, fullscreen and exit, denied/unsupported/no-op fallback, portrait dismiss");
