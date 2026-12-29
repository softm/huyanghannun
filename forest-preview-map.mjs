import {createForestPicker} from './forest-picker.mjs';
import {worldPoint,geoPoint,viewportBounds,clusterRows,nationwideView} from './forest-map-geometry.mjs';
import {typeLabel,classify,forestMarkerPalette} from './forest-state.mjs';

// Lightweight development map: visible OSM tiles only, no offline tile cache/prefetch.
// Coordinates and clusters remain available if network tiles are unavailable.
export function createPreviewMap(host,onSelect,onBounds,onGroup,tileTemplate,commonExplore){
  const picker=createForestPicker(host,onSelect);
  let center={latitude:36.5,longitude:127.8},zoom=7,rows=[],selected=null,drag=null,userPoint=null,focusReturn=null,visitPlan=null;
  const make=(tag,cls,txt)=>Object.assign(document.createElement(tag),{className:cls,...(txt?{textContent:txt}:{})});
  host.replaceChildren();host.classList.add('preview-map');
  const viewport=make('div','map-viewport');viewport.tabIndex=0;viewport.setAttribute('aria-label','휴양림 미리보기 지도. 방향키 이동, + 또는 - 확대 축소');
  let saved={favorites:new Set(),comparison:new Set()};
  const tileLayer=make('div','tile-layer'),markerLayer=make('div','marker-layer'),controls=make('div','map-controls');
  const status=make('div','map-tile-status',tileTemplate?'배경 지도 로딩 중':'배경 지도 미설정');
  const attribution=make('a','map-attribution','© OpenStreetMap contributors');
  attribution.href='https://www.openstreetmap.org/copyright';attribution.target='_blank';attribution.rel='noopener noreferrer';
  const svgNS='http://www.w3.org/2000/svg',routeLayer=document.createElementNS(svgNS,'svg');routeLayer.classList.add('forest-visit-overlay');routeLayer.setAttribute('aria-hidden','true')
  viewport.append(tileLayer,routeLayer,markerLayer);host.append(viewport,status,attribution);if(!document.documentElement.dataset.pilot)host.append(controls);
  const tiles=new Map();
  const size=()=>({width:viewport.clientWidth,height:viewport.clientHeight});
  const clamp=()=>{center.latitude=Math.max(32,Math.min(40,center.latitude));center.longitude=Math.max(123,Math.min(133,center.longitude));zoom=Math.max(5,Math.min(17,zoom));};
  function updateStatus(){const visible=[...tiles.values()];status.textContent=!tileTemplate?'배경 지도 미설정':visible.some(t=>t.dataset.state==='loaded')?'OpenStreetMap 미리보기':visible.some(t=>t.dataset.state==='failed')?'배경 지도 연결 불가 · 위치는 표시됩니다':'배경 지도 로딩 중';}
  function updateTiles(left,top,width,height){
    if(!tileTemplate)return;
    const limit=2**zoom,wanted=new Set();
    for(let x=Math.floor(left/256);x<=Math.floor((left+width-1)/256);x++)
      for(let y=Math.floor(top/256);y<=Math.floor((top+height-1)/256);y++){
        if(x<0||y<0||x>=limit||y>=limit)continue;
        const key=zoom+'/'+x+'/'+y;wanted.add(key);
        let tile=tiles.get(key);
        if(!tile){
          tile=make('img','map-tile');tile.alt='';tile.draggable=false;
          tile.onload=()=>{tile.dataset.state='loaded';updateStatus();};
          tile.onerror=()=>{tile.dataset.state='failed';tile.classList.add('tile-missing');updateStatus();};
          tile.src=tileTemplate.replace('{z}',zoom).replace('{x}',x).replace('{y}',y);
          tileLayer.append(tile);tiles.set(key,tile);
        }
        tile.style.left=(x*256-left)+'px';tile.style.top=(y*256-top)+'px';
      }
    for(const [key,tile] of tiles)if(!wanted.has(key)){tile.remove();tiles.delete(key);}
    updateStatus();
  }
  function draw({user=false,tilesChanged=true,notify=true}={}){
    const {width,height}=size();if(!width||!height)return;
    const p=worldPoint(center.latitude,center.longitude,zoom),left=p.x-width/2,top=p.y-height/2;
    if(tilesChanged)updateTiles(left,top,width,height);
    markerLayer.replaceChildren();routeLayer.replaceChildren();routeLayer.setAttribute('viewBox','0 0 '+width+' '+height)
    if(visitPlan){const xy=p=>{const v=worldPoint(p.lat,p.lng,zoom);return [v.x-left,v.y-top]},line=document.createElementNS(svgNS,'polyline');line.setAttribute('points',visitPlan.path.map(p=>xy(p).join(',')).join(' '));line.setAttribute('fill','none');line.setAttribute('stroke',visitPlan.kind==='road'?'#6d35dc':'#7855a4');line.setAttribute('stroke-width','5');if(visitPlan.kind!=='road')line.setAttribute('stroke-dasharray','7 6');routeLayer.append(line);
     visitPlan.stops.forEach((r,i)=>{const [x,y]=xy(r.point),circle=document.createElementNS(svgNS,'circle'),num=document.createElementNS(svgNS,'text');circle.setAttribute('cx',x);circle.setAttribute('cy',y-18);circle.setAttribute('r','12');circle.setAttribute('fill','#6d35a4');circle.setAttribute('stroke','#fff');num.setAttribute('x',x);num.setAttribute('y',y-13);num.setAttribute('fill','#fff');num.setAttribute('text-anchor','middle');num.setAttribute('font-size','13');num.textContent=String(i+1);routeLayer.append(circle,num)})
    }
    const [west,south,east,north]=viewportBounds(center,zoom,width,height)
    const clusters=clusterRows(rows,zoom,54,saved.nearby,{west,south,east,north})
    picker.update(clusters)
    const metrics=new Map()
    const layout=saved.roomMetric&&commonExplore?.placeMarkerMetrics(clusters.map(g=>{
      const ids=g.rows.map(r=>r.forestId),metric=saved.roomMetric(ids)
      metrics.set(g,metric)
      return {key:g,x:g.x-left,y:g.y-top,selected:ids.includes(selected),image:metric?.image}
    }),{width,height})
    for(const g of clusters){
      const x=g.x-left,y=g.y-top;if(x<-45||y<-45||x>width+45||y>height+45)continue;
      const group=g.rows,one=group.length===1,active=group.some(r=>r.forestId===selected);
      const b=make('button','forest-marker '+(one?'single-marker':'cluster-marker')+(active?' selected-marker':''),one?'●':String(group.length));
      b.type='button';b.style.left=x+'px';b.style.top=y+'px';b.dataset.marker=one?group[0].forestId:'cluster';b.dataset.count=String(group.length);
      if(commonExplore){const categories=new Set(group.map(classify)),category=categories.size===1?[...categories][0]:'';
        const visual=commonExplore.facilityMarkerStyle({category,name:group[0]?.name,zoom,nationwideZoom:nationwideView(width,height).zoom,single:one,selected:active,palette:forestMarkerPalette});
        b.classList.add('hn-facility-marker');b.dataset.hnMarkerColor=visual.color;b.dataset.hnMarkerShape=visual.shape;if(one)b.textContent=visual.symbol;
        if(visual.label&&(!layout||clusters.length===1&&layout.get(g)?.top>=0))b.append(make('span','hn-facility-label',visual.label));
        const badge=commonExplore.savedMarkerBadge?.({saved:group.filter(r=>saved.favorites.has(r.forestId)).length,compared:group.filter(r=>saved.comparison.has(r.forestId)).length});if(badge?.text){const mark=make('span','hn-saved-marker-badge',badge.text);mark.title=badge.label;b.append(mark)}
      }
      b.title=one?group[0].name+' · '+typeLabel(group[0]):group.length+'개 휴양림';
      const metric=metrics.get(g),placement=layout?.get(g)
      if(metric){if(placement)b.append(commonExplore.createMarkerMetric(document,{...metric,placement}));b.title+=' · '+metric.label}
      if(g.ranks.length){
        b.dataset.hnRank=String(g.ranks[0]);
        const text=g.ranks.join('·')+'위';
        b.append(make('b','hn-rank-chip',text));
        b.title=text+' · '+b.title;
      }
      b.setAttribute('aria-label',b.title);
      b.addEventListener('click',()=>{if(picker.open(g))return;if(one)onSelect(group[0]);else if(zoom<15){center={latitude:g.latitude,longitude:g.longitude};zoom=Math.min(17,zoom+2);draw();}else onGroup(group);});
      markerLayer.append(b);
    }
    if(userPoint){
      const pos=worldPoint(userPoint.latitude,userPoint.longitude,zoom);
      const pin=make('span','user-location-marker');pin.style.left=(pos.x-left)+'px';pin.style.top=(pos.y-top)+'px';pin.title='현재 위치';pin.setAttribute('aria-label','현재 위치');pin.dataset.userLocation='true';markerLayer.append(pin);
    }
    if(notify)onBounds(viewportBounds(center,zoom,width,height),user);
  }
  function changeZoom(delta){zoom+=delta;clamp();draw({user:true});}
  function pan(dx,dy){const p=worldPoint(center.latitude,center.longitude,zoom);center=geoPoint(p.x-dx,p.y-dy,zoom);clamp();draw({user:true});}
  for(const [label,delta] of [['+',1],['−',-1]]){const b=make('button','zoom-button',label);b.type='button';b.setAttribute('aria-label',delta>0?'지도 확대':'지도 축소');b.onclick=()=>changeZoom(delta);controls.append(b);}
  function resetView(){const v=nationwideView(viewport.clientWidth,viewport.clientHeight);center=v.center;zoom=v.zoom;draw();}
  const reset=make('button','zoom-button map-reset','전국');reset.type='button';reset.onclick=resetView;controls.append(reset);
  const pointers=new Map();
  let pinch=null,suppressClickUntil=0;
  function pair(){
    const [a,b]=pointers.values();if(!b)return null;
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)};
  }
  function capture(id){try{viewport.setPointerCapture(id)}catch{}}
  function startPinch(){
    const p=pair();if(!p||p.d<4)return;
    const r=viewport.getBoundingClientRect(),c=worldPoint(center.latitude,center.longitude,zoom);
    pinch={...p,zoom,anchor:geoPoint(c.x+p.x-r.left-r.width/2,c.y+p.y-r.top-r.height/2,zoom)};
    drag=null;for(const id of pointers.keys())capture(id);
    viewport.classList.add('dragging');
  }
  viewport.addEventListener('pointerdown',e=>{
    if(e.button!==0||e.pointerType!=='touch'&&e.target.closest('button'))return;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pointers.size===1){
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,armed:!e.target.closest('button')&&e.pointerType!=='touch'};
      if(drag.armed){capture(e.pointerId);viewport.classList.add('dragging');}
    }else if(pointers.size===2)startPinch();
    else {drag=null;pinch=null;for(const id of pointers.keys())capture(id);}
  });
  viewport.addEventListener('pointermove',e=>{
    if(!pointers.has(e.pointerId))return;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pinch&&pointers.size===2){
      const p=pair(),r=viewport.getBoundingClientRect();
      zoom=Math.max(5,Math.min(17,pinch.zoom+Math.round(Math.log2(Math.max(4,p.d)/pinch.d))));
      const a=worldPoint(pinch.anchor.latitude,pinch.anchor.longitude,zoom);
      center=geoPoint(a.x-(p.x-r.left-r.width/2),a.y-(p.y-r.top-r.height/2),zoom);clamp();draw({user:true});
    }else if(drag?.id===e.pointerId&&pointers.size===1){
      if(!drag.armed&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<8)return;
      drag.armed=true;capture(e.pointerId);viewport.classList.add('dragging');
      pan(e.clientX-drag.x,e.clientY-drag.y);drag.x=e.clientX;drag.y=e.clientY;
    }
  });
  const end=e=>{
    if(!pointers.has(e.pointerId))return;
    const acted=!!pinch||pointers.size>1||drag?.armed;
    pointers.delete(e.pointerId);drag=null;pinch=null;
    // Do not convert the remaining finger of a pinch into a new pan or click.
    if(acted)suppressClickUntil=performance.now()+350;
    if(!pointers.size)viewport.classList.remove('dragging');
  };
  viewport.addEventListener('pointerup',end);viewport.addEventListener('pointercancel',end);
  viewport.addEventListener('lostpointercapture',e=>{if(!viewport.hasPointerCapture(e.pointerId))end(e)});
  viewport.addEventListener('click',e=>{if(e.detail!==0&&performance.now()<suppressClickUntil){e.preventDefault();e.stopImmediatePropagation()}},true);
  viewport.addEventListener('wheel',e=>{if(e.deltaY){e.preventDefault();changeZoom(e.deltaY<0?1:-1)}},{passive:false});
  viewport.addEventListener('keydown',e=>{if(e.target!==viewport)return;const commands={ArrowLeft:()=>pan(80,0),ArrowRight:()=>pan(-80,0),ArrowUp:()=>pan(0,80),ArrowDown:()=>pan(0,-80),'+':()=>changeZoom(1),'=':()=>changeZoom(1),'-':()=>changeZoom(-1)};if(commands[e.key]){e.preventDefault();commands[e.key]();}});
  const observer=new ResizeObserver(()=>draw());observer.observe(viewport);
  resetView();
  return {view(){const [west,south,east,north]=viewportBounds(center,zoom,viewport.clientWidth,viewport.clientHeight);return {center:{lat:center.latitude,lng:center.longitude},zoom,width:viewport.clientWidth,height:viewport.clientHeight,bounds:{west,south,east,north}}},setView(v){center={latitude:v.center.lat,longitude:v.center.lng};zoom=v.zoom;clamp();draw()},zoomBy:changeZoom,setVisitRoute(plan){visitPlan=plan;draw({tilesChanged:false,notify:false})},render(next,id,flags=saved){rows=next;selected=id;saved=flags;draw({tilesChanged:false,notify:false});},releaseFocus(){const saved=focusReturn;focusReturn=null;if(saved&&zoom===saved.zoom&&center.latitude===saved.after.latitude&&center.longitude===saved.after.longitude){center=saved.before;draw()}},select(r,{focus=true,preserveZoom=false,markerRect}={}){selected=r.forestId;if(focus){focusReturn=null;center={latitude:r.latitude,longitude:r.longitude};zoom=preserveZoom?zoom:Math.max(zoom,12);clamp();}if(markerRect&&markerRect.width>=48&&markerRect.height>=48){const p=worldPoint(r.latitude,r.longitude,zoom),c=worldPoint(center.latitude,center.longitude,zoom),x=p.x-c.x+viewport.clientWidth/2,y=p.y-c.y+viewport.clientHeight/2;if(x<markerRect.left||x>markerRect.right||y<markerRect.top||y>markerRect.bottom){const before={...center};center=geoPoint(c.x+x-(markerRect.left+markerRect.right)/2,c.y+y-(markerRect.top+markerRect.bottom)/2,zoom);clamp();focusReturn={before,after:{...center},zoom};}}draw();},setLocation(point){userPoint=point;if(point&&point.latitude>=32&&point.latitude<=40&&point.longitude>=123&&point.longitude<=133){const target=commonExplore?.currentLocationView({lat:point.latitude,lng:point.longitude},zoom);center=target?{latitude:target.center.lat,longitude:target.center.lng}:{...point};zoom=target?.zoom??8;}draw();},resize(){draw();},reset:resetView,destroy(){picker.close();observer.disconnect();}};
}
