import {createNaverAdapter} from './shared/naver.mjs'
import {clusterRows,nationwideView} from './forest-map-geometry.mjs'

// Forest-specific clustering and interactions remain local; common adapter owns
// SDK surface, resize, tile lifecycle, diffed marker handles and location style.
const point=p=>({lat:p.latitude,lng:p.longitude})
export function createForestPilotMap(host,onSelect,onBounds=()=>{},onGroup=()=>{}){
  const maps=globalThis.naver.maps
  host.replaceChildren()
  const initial=nationwideView(host.clientWidth,host.clientHeight)
  const common=createNaverAdapter({maps,host,center:point(initial.center),zoom:initial.zoom,options:maps.MapTypeId?{mapTypeId:maps.MapTypeId.HYBRID}: {},
    icon(g){
      const id=g.ids.length===1?encodeURIComponent(g.ids[0]):'cluster'
      const single=g.ids.length===1
      const label=single&&g.selected?'<span class="forest-selected-label">'+String(g.rows[0]?.name??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]))+'</span>':''
      const content='<span data-naver-marker="'+id+'" data-count="'+g.ids.length+'" class="naver-marker '+(single?'naver-single':'naver-cluster')+(g.selected?' selected-marker':'')+'">'+(single?'●':g.ids.length)+label+'</span>'
      return {content,anchor:new maps.Point(single?14:18,single?14:18)}
    }
  })
  let rows=[],selected=null,groups=new Map(),disposed=false
  function draw(){
    if(disposed)return
    const next=new Map(),add=[],update=[],remove=[]
    for(const g of clusterRows(rows,common.instance.getZoom())){
      const ids=g.rows.map(r=>r.forestId)
      const key=JSON.stringify([...ids].sort())
      const item={key,ids,point:point(g),selected:ids.includes(selected),rows:g.rows}
      next.set(key,item)
      const before=groups.get(key)
      if(!before)add.push(item)
      else if(before.selected!==item.selected||before.point.lat!==item.point.lat||before.point.lng!==item.point.lng)update.push(item)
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
  common.on('idle',()=>{draw();notify()})
  common.on('tiles',notify)
  common.on('marker',key=>{
    const g=groups.get(key)
    if(!g)return
    const zoom=common.instance.getZoom()
    if(g.rows.length===1)onSelect(g.rows[0])
    else if(zoom<15)common.setView({center:g.point,zoom:Math.min(17,zoom+2)})
    else onGroup(g.rows)
  })
  return {
    releaseFocus:()=>common.releaseFocus(),ready:common.ready,view:common.view,setView:common.setView,zoomBy:common.zoomBy,getMapType:common.getMapType,setMapType:common.setMapType,
    render(next,id){rows=next;selected=id;draw()},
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
      if(p&&p.latitude>=32&&p.latitude<=40&&p.longitude>=123&&p.longitude<=133)common.setView({center:point(p),zoom:8})
    },
    resize:common.resize,
    reset(){const v=nationwideView(host.clientWidth,host.clientHeight);common.setView({center:point(v.center),zoom:v.zoom})},
    destroy(){if(disposed)return;disposed=true;common.destroy();groups.clear()}
  }
}
