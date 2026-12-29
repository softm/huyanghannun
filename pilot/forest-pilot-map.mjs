import {createForestPicker} from './forest-picker.mjs';
import {createMarkerMetric,savedMarkerBadge} from './shared/saved-order.mjs'
import {createNaverVisitOverlay} from './shared/visit-route.mjs'
import {createNaverAdapter} from './shared/naver.mjs'
import {facilityMarkerStyle,placeMarkerMetrics} from './shared/markers.mjs'
import {currentLocationView} from './shared/explore.mjs'
import {classify,forestMarkerPalette} from './forest-state.mjs'
import {clusterRows,nationwideView,worldPoint} from './forest-map-geometry.mjs'

// Forest-specific clustering and interactions remain local; common adapter owns
// SDK surface, resize, tile lifecycle, diffed marker handles and location style.
const point=p=>({lat:p.latitude,lng:p.longitude})
export function createForestPilotMap(host,onSelect,onBounds=()=>{},onGroup=()=>{},locationViewport){
  const picker=createForestPicker(host,onSelect);
  const maps=globalThis.naver.maps
  host.replaceChildren()
  const initial=nationwideView(host.clientWidth,host.clientHeight)
  const common=createNaverAdapter({maps,host,center:point(initial.center),zoom:initial.zoom,options:maps.MapTypeId?{mapTypeId:maps.MapTypeId.HYBRID}: {},
    icon(g){
      const id=g.ids.length===1?encodeURIComponent(g.ids[0]):'cluster'
      const single=g.ids.length===1
      const esc=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]))
      const visual=g.visual
      const label=visual.label?'<span class="hn-facility-label">'+esc(visual.label)+'</span>':''
      const badge=visual.badge?.text?'<span class="hn-saved-marker-badge" title="'+esc(visual.badge.label)+'">'+esc(visual.badge.text)+'</span>':''
      const metric=visual.metric?.placement?createMarkerMetric(document,visual.metric).outerHTML:''
      const ranks=visual.ranks
      const chip=ranks.length?'<b class="hn-rank-chip">'+ranks.join('·')+'위</b>':''
      const rankAttr=ranks.length?' data-hn-rank="'+ranks[0]+'"':''
      const title=[ranks.length?ranks.join('·')+'위':'',single?g.rows[0]?.name:g.ids.length+'개 휴양림',visual.metric?.label].filter(Boolean).join(' · ')
      const content='<span data-naver-marker="'+id+'" data-count="'+g.ids.length+'" data-hn-marker-color="'+visual.color+'" data-hn-marker-shape="'+visual.shape+'" class="naver-marker hn-facility-marker '+(single?'naver-single':'naver-cluster')+(g.selected?' selected-marker':'')+'" '+('aria-label="'+esc(title)+'"')+rankAttr+'>'+chip+esc(single?visual.symbol:g.ids.length) +label+badge+metric+'</span>'
      return {content,anchor:new maps.Point(single?14:18,single?14:18)}
    }
  })
  const route=createNaverVisitOverlay({maps,map:common.instance})
  let rows=[],selected=null,saved={favorites:new Set(),comparison:new Set()},groups=new Map(),disposed=false
  function draw(){
    if(disposed)return
    const next=new Map(),add=[],update=[],remove=[]
    const zoom=common.instance.getZoom(),nationwideZoom=nationwideView(host.clientWidth,host.clientHeight).zoom
    const clusters=clusterRows(rows,zoom,54,saved.nearby,saved.nearby?common.view().bounds:null)
    picker.update(clusters)
    for(const g of clusters){
      const ids=g.rows.map(r=>r.forestId)
      const key=JSON.stringify([...ids].sort())
      const categories=new Set(g.rows.map(classify)),category=categories.size===1?[...categories][0]:''
      const visual=facilityMarkerStyle({category,name:g.rows[0]?.name,zoom,nationwideZoom,selected:ids.includes(selected),single:ids.length===1,palette:forestMarkerPalette})
      visual.ranks=g.ranks
      visual.metric=saved.roomMetric?.(ids)
      visual.badge=savedMarkerBadge({saved:ids.filter(id=>saved.favorites.has(id)).length,compared:ids.filter(id=>saved.comparison.has(id)).length})
      const item={key,ids,point:point(g),selected:ids.includes(selected),rows:g.rows,visual}
      next.set(key,item)
    }
    if(saved.roomMetric){
      const pins=[]
      for(const item of next.values()){
        let offset
        try{offset=common.project(item.point)}catch{/* Projection may not be ready until idle. */}
        if(!Number.isFinite(offset?.x)||!Number.isFinite(offset?.y)){
          const {center,width,height}=common.view()
          const origin=worldPoint(center.lat,center.lng,zoom),p=worldPoint(item.point.lat,item.point.lng,zoom)
          offset={x:p.x-origin.x+width/2,y:p.y-origin.y+height/2}
        }
        pins.push({key:item.key,x:offset.x,y:offset.y,selected:item.selected,image:item.visual.metric?.image})
      }
      const viewport={width:host.clientWidth,height:host.clientHeight}
      const layout=placeMarkerMetrics(pins,viewport)
      // A lone result may be projected outside the old view until the SDK settles.
      if(pins.length===1&&!layout.size){
        const pin=pins[0]
        const centered={...pin,x:viewport.width/2,y:viewport.height/2}
        const initial=placeMarkerMetrics([centered],viewport).get(pin.key)
        if(initial)layout.set(pin.key,initial)
      }
      for(const {key,visual} of next.values()){
        if(visual.metric)visual.metric.placement=layout.get(key)
        if(pins.length>1||visual.metric?.placement?.top<0)visual.label=''
      }
    }
    for(const [key,item] of next){
      const before=groups.get(key)
      if(!before)add.push(item)
      else if(before.selected!==item.selected||JSON.stringify(before.visual)!==JSON.stringify(item.visual)||before.point.lat!==item.point.lat||before.point.lng!==item.point.lng)update.push(item)
    }
    for(const key of groups.keys())if(!next.has(key))remove.push(key)
    groups=next
    common.patch({add,update,remove})
  }
  function notify(){
    if(disposed)return
    const {bounds:b}=common.view()
    onBounds([b.west,b.south,b.east,b.north])
  }
  locationViewport?.attach(common)
  let clusterMove=false
  common.on('idle',()=>{
    draw();notify()
    if(clusterMove){clusterMove=false;locationViewport?.moved(common.view().bounds)}
  })
  common.on('tiles',()=>{if(saved.roomMetric)draw();notify()})
  common.on('marker',key=>{
    const g=groups.get(key)
    if(!g||picker.open(g.visual))return
    const zoom=common.instance.getZoom()
    if(g.rows.length===1)onSelect(g.rows[0])
    else if(zoom<15){clusterMove=true;common.setView({center:g.point,zoom:Math.min(17,zoom+2)})}
    else onGroup(g.rows)
  })
  return {
    releaseFocus:()=>common.releaseFocus(),ready:common.ready,view:common.view,setView:common.setView,zoomBy:common.zoomBy,getMapType:common.getMapType,setMapType:common.setMapType,
    setVisitRoute:route.draw,
    render(next,id,flags=saved){rows=next;selected=id;saved=flags;draw()},
    select(r,{focus=true,preserveZoom=false,markerRect}={}){
      selected=r.forestId
      if(focus){
        const v=common.view(),p=point(r)
        const visible=p.lat>=v.bounds.south&&p.lat<=v.bounds.north&&p.lng>=v.bounds.west&&p.lng<=v.bounds.east
        if(!preserveZoom||!visible)common.setView({center:p,zoom:preserveZoom?v.zoom:Math.max(12,v.zoom)})
      }
      if(markerRect)common.focusPoint(point(r),markerRect)
      draw()
    },
    setLocation(p){
      common.setLocation(p?point(p):null)
      if(p&&p.latitude>=32&&p.latitude<=40&&p.longitude>=123&&p.longitude<=133){const target=currentLocationView(point(p),common.instance.getZoom());if(target)common.setView(target)}
    },
    resize:common.resize,
    reset(){const v=nationwideView(host.clientWidth,host.clientHeight);common.setView({center:point(v.center),zoom:v.zoom})},
    destroy(){if(disposed)return;picker.close();disposed=true;locationViewport?.detach();route.clear();common.destroy();groups.clear()}
  }
}
