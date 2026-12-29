// softm/hannun-map-web 0.4.62 @ e0ef4a35c5f78ffdf63eef01f3cce5b4eb6e7cbc src/marker-ranks.mjs
import {visibleMarkerRanks} from './marker-ranks-0f26dc532e.mjs';
const MAX=85.05112878;
export function worldPoint(lat,lng,zoom){
  const scale=256*2**zoom, sin=Math.sin(Math.max(-MAX,Math.min(MAX,lat))*Math.PI/180);
  return {x:(lng+180)/360*scale,y:(0.5-Math.log((1+sin)/(1-sin))/(4*Math.PI))*scale};
}
export function geoPoint(x,y,zoom){
  const scale=256*2**zoom;
  return {longitude:x/scale*360-180,latitude:Math.atan(Math.sinh(Math.PI*(1-2*y/scale)))*180/Math.PI};
}
export function viewportBounds(center,zoom,width,height){
  const p=worldPoint(center.latitude,center.longitude,zoom);
  const sw=geoPoint(p.x-width/2,p.y+height/2,zoom),ne=geoPoint(p.x+width/2,p.y-height/2,zoom);
  return [sw.longitude,sw.latitude,ne.longitude,ne.latitude];
}
// Grid in projected world pixels: deterministic and avoids disappearing identical-coordinate rows.
export function clusterRows(rows,zoom,size=54,nearby=false,bounds=null){
  const ranks=visibleMarkerRanks(nearby?rows:[],r=>r.forestId,r=>!bounds||
    (r.longitude>=bounds.west && r.longitude<=bounds.east && r.latitude>=bounds.south && r.latitude<=bounds.north));
  const groups=new Map();
  for(const r of rows){
    const p=worldPoint(r.latitude,r.longitude,zoom);
    const key=Math.floor(p.x/size)+':'+Math.floor(p.y/size);
    if(!groups.has(key))groups.set(key,{rows:[],x:0,y:0,ranks:[]});
    const g=groups.get(key);
    if(ranks.has(r.forestId))g.ranks.push(ranks.get(r.forestId));
    g.rows.push(r);g.x+=p.x;g.y+=p.y;
  }
  return [...groups.values()].map(g=>{const p={x:g.x/g.rows.length,y:g.y/g.rows.length};return {...p,...geoPoint(p.x,p.y,zoom),rows:g.rows,ranks:g.ranks,rankedIds:g.rows.filter(r=>ranks.has(r.forestId)).map(r=>r.forestId)};});
}

// Fit the Korean mainland and Jeju with room for markers and controls.
export function nationwideView(width,height){
 const nw=worldPoint(38.55,125.7,0),se=worldPoint(33.05,129.65,0);
 const margin=64,spanX=se.x-nw.x,spanY=se.y-nw.y;
 const zoom=Math.max(5,Math.min(7,Math.floor(Math.log2(Math.min(Math.max(1,width-margin)/spanX,Math.max(1,height-margin)/spanY)))));
 return {center:geoPoint((nw.x+se.x)/2,(nw.y+se.y)/2,0),zoom};
}
