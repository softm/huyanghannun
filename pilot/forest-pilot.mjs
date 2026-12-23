import {mountMapUI} from './shared/ui.mjs'
import {createReturnStore} from './shared/session.mjs'
import {classify,typeLabel} from './forest-state.mjs'
import {facilityLabels} from './forest-discovery.mjs'

// Forest providers own projection, viewport filtering and cluster clicks.
// The shared controller owns list selection, dialogs and the responsive UI.
export function mountForestPilot({map,detail,query,favorites,comparison,distanceLabel,showDetail,resize,focus,zoomBy,mapType,getView,setView,getMapType,setMapType,workspaceChange,shareFilters,refreshData,captureService,restoreService}){
  const $=id=>document.getElementById(id)
  const host=document.createElement('div')
  host.id='forest-pilot'
  const workspace=$('workspace')
  workspace.before(host)
  const toolbar=document.querySelector('.map-toolbar')
  const results=document.querySelector('.results-bar')
  document.querySelector('.brand p').replaceWith($('map-provider'))
  document.querySelector('.view-actions').prepend(toolbar)
  const controls=document.createElement('div')
  controls.className='pilot-controls'
  results.before(controls)
  const filters=document.createElement('details')
  filters.id='pilot-filters'
  const summary=document.createElement('summary')
  summary.textContent='지역·숙박·시설·거리 필터'
  const panel=document.querySelector('.search-panel')
  controls.append(filters,results)
  filters.append(summary,panel)
  const body=document.createElement('div')
  body.className='forest-detail-body'
  body.append(...detail.children)
  detail.append(body)
  $('detail-address').before($('detail-type'))
  const actions=document.createElement('div')
  actions.className='forest-actions'
  actions.append($('compare-toggle'),$('favorite-toggle'))
  $('detail-fields').before(actions,$('compare-status'),$('favorite-status'))
  let catalog=[], storage, searchSnapshot, restoringAccount=false
  let finishInitialization, initialized=new Promise(resolve=>finishInitialization=resolve)
  try { storage=sessionStorage } catch {}
  const returnStore=storage?createReturnStore({storage,key:"huyanghannun:host"}):null
  const badge=r=>[favorites.has(r.forestId)?'★ 즐겨찾기':'',comparison.has(r.forestId)?'비교함':''].filter(Boolean).join(' · ')
  function card({forest:r},doc){
    const fragment=doc.createDocumentFragment()
    const fields=[
      ['strong',r.name],['span',r.address || '주소 정보 없음'],
      ['small',[distanceLabel(r),...facilityLabels(r)].filter(Boolean).join(' · ')],
      ['em',badge(r)]
    ]
    for(const [tag,value] of fields){
      const node=doc.createElement(tag)
      node.textContent=value
      if(tag==='strong'){
        const chip=doc.createElement('span')
        chip.className='type-chip'
        chip.dataset.type=classify(r)
        chip.textContent=typeLabel(r)
        node.prepend(chip)
      }
      fragment.append(node)
    }
    return fragment
  }
  query.closest('label').hidden=true
  query.setAttribute('aria-label','휴양림명·주소·지역')
  const ui=mountMapUI(host,{
    interactionProfile:'hannun',policy:{viewport:'manual',initialSheet:'focus',pullRefresh:true},
    searchInput:query,history:true,returnKey:'huyanghannun',
    onBack(){
      for(const id of ['compare-dialog','group-detail']){const d=$(id);if(d?.open){d.close();return true}}
      if(filters.open){filters.open=false;return true}
      return false
    },
    shareState:()=>({filters:shareFilters()}),shareFilterKeys:['region','type','stay','facility'],
    onRefresh:refreshData,
    onSearch:()=>query.dispatchEvent(new Event('input')),
    onWorkspace(next,app,previous){
      if(next==='saved')searchSnapshot=previous
      workspaceChange(next)
      if(next==='search'&&searchSnapshot){
        const saved={...searchSnapshot,workspace:'search',detailId:null}
        saved.controller.scope='query'
        app.restore(saved);searchSnapshot=null
      }
    },
    controls:{
      locate:()=>{$('locate').click()},fit:()=>{$('fit-nationwide').click()},
      plus:()=>zoomBy(1),minus:()=>zoomBy(-1),layers:app=>{if(!mapType())app.toast("지도 유형 변경은 네이버 지도에서 지원됩니다.");app.root.querySelector("[data-action=layers]").setAttribute("aria-pressed",String(getMapType()==="hybrid"))},
      filter:()=>{filters.open=true;summary.focus()},search:app=>{app.root.dataset.search="true";query.focus()},
      
      research:()=>{$('research').click()}
    },
    bottomNav:[{icon:'search',label:'휴양림 찾기',run:app=>{app.setWorkspace('search');app.setMode('map')}},{icon:'saved',label:'즐겨찾기',run:app=>app.setWorkspace(app.root.dataset.workspace==='saved'?'search':'saved')},{icon:'list',label:'비교함',run:app=>{$('compare-open').disabled?app.toast('비교할 휴양림을 담아 주세요.'): $('compare-open').click()}}],
    title:'휴양림한눈',storage,storageKey:'huyang:pilot:list:v1',
    theme:{primary:'#176248',accent:'#b64c26',sidebar:'380px'},
    menu:[
      {label:'즐겨찾기 / 검색 결과',run(app){app.setWorkspace(app.root.dataset.workspace==='saved'?'search':'saved')}},
      {label:'검색 필터 열기',run(){filters.open=true;summary.focus()}},
      {label:'비교함 보기',run(app){if($('compare-open').disabled)app.toast('상세 화면에서 비교할 휴양림을 담아 주세요.');else $('compare-open').click()}},
      {label:'전국 지도 보기',run(app){app.setMode('map');$('fit-nationwide').click()}}
    ],
    createMap(canvas){
      canvas.append(map)
      return {
        view:()=>getView()??({bounds:{west:124,south:33,east:132,north:39},center:{lat:36.5,lng:127.8},width:canvas.clientWidth,height:canvas.clientHeight,zoom:7}),
        resize, on:()=>()=>{},patch(){},setView,getMapType,setMapType
      }
    },
    // Do not pass points to a second renderer. Existing clusterRows operates on
    // the canonical forest rows and applies bounds only on explicit research.
    source:()=>({items:catalog.map(forest=>({id:forest.forestId,name:forest.name,forest}))}),
    card,
    detail({forest}){
      // The library detaches the slot before navigating to the next item.
      detail.append(body)
      showDetail(forest)
      return body
    },
    reposition(row,rect){if(row?.forest&&rect)focus(row.forest,false,true,rect)},
    render(state,{markerRect}){
      if(state.reason==='layout')return
      if(state.selectedId){
        const row=catalog.find(r=>r.forestId===state.selectedId)
        if(row)focus(row,!restoringAccount&&state.reason!=='marker',state.reason.startsWith('scroll'),restoringAccount?null:markerRect)
      }else if(state.reason==='list')focus(null)
    }
  })
  workspace.hidden=true
  const root=ui.root
  // Native host calls this synchronously and only falls back to goBack if false.
  window.hannunMapHost=Object.freeze({
    handleBack:()=>ui.handleBack(),
    // Called only by the trusted host before/after its own authenticated flow.
    saveReturn:()=>returnStore?.save({ui:ui.snapshot(),service:captureService(),searchSnapshot})??null,
    async restoreReturn(token){
      if(!await initialized)return false
      const state=returnStore?.consume(token)
      if(!state?.ui||!state.service)return false
      restoringAccount=true
      try{
        searchSnapshot=state.searchSnapshot
        restoreService(state.service)
        const result=await ui.restore(state.ui)
        return !result?.cancelled
      }finally{restoringAccount=false}
    }
  })
  $('detail-close').onclick=()=>ui.closeDetail()
  return {
    finishInitialization,
    select:id=>ui.controller.select(id,'marker'),
    restoreShared(state){if(!state)return;ui.setMode(state.mode);ui.setView(state.listView);if(state.id)ui.controller.select(state.id,'marker')},
    sync(rows){
      const same=rows.length===catalog.length && rows.every((r,i)=>r.forestId===catalog[i].forestId)
      catalog=rows
      if(restoringAccount)return
      // Updating a saved flag must preserve the open detail and its return target.
      if(same && root.querySelector('.hn-detail').open){
        root.querySelectorAll('.hn-row em').forEach((el,i)=>{el.textContent=badge(rows[i])})
        return
      }
      ui.search({text:query.value},{scope:root.dataset.workspace==='saved'?'saved':'query'})
    }
  }
}
