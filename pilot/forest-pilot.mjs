import {openLinkActions} from './shared/link-actions.mjs'
import {mountStays} from './forest-stays.mjs'
import {catalogFor} from './forest-rooms.mjs'
import {districtName,mountLocationHelp,mountSearchTools,mountPwaGuide,photoCategory} from './shared/discovery-tools.mjs'
import {classifyForestPhoto,classifyRoomPhoto} from './forest-categories.mjs'
import {forestPhotos} from './forest-photos.mjs'
import {mountDetailTools,mountDetailCatalog} from './shared/detail-tools.mjs'
import {createMapShareUrl} from './shared/session.mjs'
import {visitRouteSummary} from './shared/visit-route.mjs'
import {mountMapUI,mountResultLayout} from './shared/ui.mjs'
import {mountCompareTray} from './shared/compare-tray.mjs'
import {mountSavedWorkspace,createCollectionMenu,appendSavedCard} from './shared/comparison-workspace.mjs'
import {mountFilterSummary,mountFilterPopup} from './shared/filter-popup.mjs'
import {navigationLinks} from './shared/navigation.mjs'
import {mapIcon} from './shared/icons.mjs'
import {createReturnStore} from './shared/session.mjs'
import {classify,typeLabel} from './forest-state.mjs'
import {facilityLabels} from './forest-discovery.mjs'

// Forest providers own projection, viewport filtering and cluster clicks.
// The shared controller owns list selection, dialogs and the responsive UI.
// The test account has a separate cloud vault. Login never transfers on-device data.
function openForestTestLogin(){
  const dialog=document.createElement('dialog');
  dialog.setAttribute('aria-labelledby','forest-test-heading');
  dialog.style.cssText='width:min(90vw,380px);box-sizing:border-box;border:0;border-radius:18px;padding:22px;color:#193c31';
  dialog.innerHTML=`<form style="display:grid;gap:14px" autocomplete="off">
    <h2 id="forest-test-heading" style="margin:0;font-size:19px">테스트 계정 로그인</h2>
    <small>발급받은 테스트 계정 전용입니다. 일반 계정과 분리된 공용 테스트 보관소입니다. 실제 개인 자료를 저장하지 마세요. 로그인 후 메뉴에서 ‘계정 자료 동기화’를 선택하세요.</small>
    <label>아이디<input name="username" required autocapitalize="none" spellcheck="false" style="display:block;box-sizing:border-box;width:100%;padding:10px;font-size:16px"></label>
    <label>비밀번호<input name="password" type="password" required autocomplete="off" style="display:block;box-sizing:border-box;width:100%;padding:10px;font-size:16px"></label>
    <small role="status"></small>
    <div style="display:flex;justify-content:end;gap:12px"><button type="button">취소</button><button type="submit" style="background:#174e3d;color:white;padding:10px 18px;border:0;border-radius:10px">로그인</button></div>
  </form>`;
  const form=dialog.querySelector('form'),submit=form.querySelector('[type=submit]'),status=form.querySelector('[role=status]');
  form.querySelector('[type=button]').onclick=()=>dialog.close();
  dialog.onclose=()=>{form.reset();dialog.remove()};
  form.onsubmit=async e=>{
    e.preventDefault();
    if(submit.disabled)return;
    submit.disabled=true;
    status.textContent='연결 중…';
    try{
      const {createCloudflareAccountClient}=await import('https://softm.github.io/services/cloudflare-account/src/client.mjs?v=forest-test-20261227');
      if(!dialog.open)return;
      const client=createCloudflareAccountClient({siteId:'huyanghannun',baseUrl:'https://softm-hannun-account.softm.workers.dev'});
      await client.loginForestTest(form.elements.username.value.trim(),form.elements.password.value.trim());
      form.reset();
      location.reload();
    }catch(err){
      status.textContent=err.message.includes('로그아웃')?err.message:'테스트 계정 정보와 네트워크 연결을 확인해 주세요.';
      form.elements.password.value='';
      submit.disabled=false;
    }
  };
  document.body.append(dialog);dialog.showModal();
}

export function mountForestPilot({savedBriefing,savedKind,selectSaved,comparisonReport,createForestSavedSync,resetFilters,applyRooms,getRows,addressSearch,chooseAddress,registration,map,detail,query,favorites,comparison,reorderSaved,routeReport,comparisonItems,distanceLabel,showDetail,changeComparison,changeFavorite,reportFor,shareSaved,planSaved,sharedState,shareShared,routeShared,compareShared,closeSupplement,clearSharedView,openSavedSync,closeSavedSync,resize,focus,zoomBy,mapType,getView,setView,getMapType,setMapType,workspaceChange,shareFilters,refreshData,captureService,restoreService}){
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
  const filters=document.createElement('button')
  filters.type='button';filters.id='pilot-filters';filters.className='forest-filter-trigger'
  filters.append(mapIcon(document,'filter'),document.createTextNode(' 필터'))
  filters.setAttribute('aria-haspopup','dialog')
  let matches=null
  const stays=mountStays(getRows,createForestSavedSync,(items,season)=>{
    ui.setWorkspace('search');ui.closeDetail();ui.setMode('map');ui.setSheet('split')
    applyRooms(items,season)
  })
  const stayButton=navButton('bed','객실·가격',()=>stays.open())
  stayButton.id='stay-search'
  const filterBar=document.createElement('div')
  filterBar.className='forest-filter-bar';filterBar.append(filters,stayButton)
  controls.dataset.hnFilterContainer=filterBar.dataset.hnFilterContainer=filters.dataset.hnFilterTrigger=""
  controls.append(filterBar,results)
  const panel=document.querySelector('.search-panel')
  const filterPopup=mountFilterPopup({content:panel,title:'휴양림 검색 필터'})
  filters.onclick=()=>filterPopup.open(filters)
  const body=document.createElement('div')
  body.className='forest-detail-body'
  body.append(...detail.children)
  detail.append(body)
  $('detail-address').before($('detail-type'))
  const actions=document.createElement('div')
  actions.className='forest-actions'
  actions.append($('compare-toggle'),$('favorite-toggle'))
  $('detail-fields').before($('compare-status'),$('favorite-status'))
  const directions=document.createElement('a');directions.target='_blank';directions.rel='noopener noreferrer';directions.append(mapIcon(document,'directions'),document.createTextNode(' 길찾기'))
  const phone=document.createElement('a');phone.append(mapIcon(document,'phone'),document.createTextNode(' 전화'))
  actions.prepend(phone,directions)
  const detailTools=document.createElement('div');detailTools.dataset.hnSwipeIgnore='';$('detail-address').before(detailTools)
  const detailMetrics=document.createElement('div');detailMetrics.className='hn-card-metrics forest-detail-metrics'
  $('detail-reservation').after(detailMetrics)
  const rooms=document.createElement('div');rooms.dataset.hnSwipeIgnore='';detailMetrics.after(rooms)
  function navButton(icon,label,run){const b=document.createElement('button');b.type='button';b.append(mapIcon(document,icon),document.createTextNode(' '+label));b.onclick=run;return b}
  const mapInfo=document.createElement('div');mapInfo.className='forest-map-info'
  const mapTitle=document.createElement('strong');mapTitle.textContent='전국 자연휴양림 지도'
  mapInfo.append(mapTitle,$('map-provider'))
  let catalog=[], storage, searchSnapshot, restoringAccount=false, tray, savedWorkspace, sharedWorkspace, routeBanner
  let finishInitialization, initialized=new Promise(resolve=>finishInitialization=resolve)
  try { storage=sessionStorage } catch {}
  const returnStore=storage?createReturnStore({storage,key:"huyanghannun:host"}):null
  const badge=r=>[matches?.has(r.forestId)?matches.get(r.forestId).size+"개 객실":"",favorites.has(r.forestId)?'★ 즐겨찾기':'',comparison.has(r.forestId)?'비교함':''].filter(Boolean).join(' · ')
  const metricIcon=label=>({'숙박':'bed','수용 인원':'users','거리':'locate','입장료':'price'}[label]||'info')
  const metricTone=(label,value)=>value==='정보 없음'||value==='미설정'?'muted':label==='숙박'?'accent':'normal'
  function card({forest:r},doc){
    const fragment=doc.createDocumentFragment()
    const fields=[
      ['strong',r.name],['span',r.address || '주소 정보 없음'],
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
    const metrics=doc.createElement('div');metrics.className='hn-card-metrics'
    for(const [label,value] of [['숙박',r.stayAvailable==='Y'?'가능':r.stayAvailable==='N'?'불가':'정보 없음'],['수용 인원',r.capacity?String(r.capacity)+'명':'정보 없음'],['구분',typeLabel(r)],['거리',distanceLabel(r)||'미설정']]){
      const metric=doc.createElement('span');metric.className='hn-metric'
      const k=doc.createElement('small'),v=doc.createElement('b');k.append(mapIcon(doc,metricIcon(label)),doc.createTextNode(label));v.textContent=value;metric.dataset.tone=metricTone(label,value);metric.append(k,v);metrics.append(metric)
    }
    fragment.append(metrics)
    const tags=doc.createElement('small');tags.className='hn-row-tags'
    const cover=forestPhotos(r)[0]
    if(cover?.source.includes('goodsId=')){
      const tag=doc.createElement('i');tag.textContent='객실 사진';tags.append(tag)
    }
    for(const text of facilityLabels(r)){const tag=doc.createElement('i');tag.textContent=text;tags.append(tag)}
    fragment.append(tags)
    return fragment
  }
  query.closest('label').hidden=true
  query.setAttribute('aria-label','휴양림명·주소·지역')
  const tools=mountSearchTools(document,{
    search:addressSearch,
    onVoice:text=>{
      ui.setWorkspace('search');ui.closeDetail()
      query.value=text;query.dispatchEvent(new Event('input'))
      if(matchMedia('(max-width:1000px)').matches)ui.setMode('list')
      ui.toast('음성 검색 · '+text)
    },
    onPlace:item=>{
      ui.setWorkspace('search');ui.closeDetail();ui.setMode('map')
      if(!chooseAddress(item)){ui.toast('지도 준비 후 다시 시도하세요.');return false}
      ui.setSheet('split');ui.toast(item.label+' 주변 50 km')
    }
  })
  const pwa=mountPwaGuide(document,{registration,notify:text=>ui.toast(text)})
  function enterSaved(app,kind='favorites'){
    app.closeDetail()

    selectSaved(kind)
    app.setWorkspace('saved')
  }
  const destinations=createCollectionMenu(kind=>enterSaved(ui,kind))
  const ui=mountMapUI(host,{
    savedCards:true,savedIcon:'heart',savedLabel:'즐겨찾기',openSaved:enterSaved,
    mobileFilters:[['region','지역','locate'],['stay','숙박','bed'],['sort','정렬','list']].map(([id,label,icon])=>({
      label,icon,run(app,trigger){filterPopup.open(trigger);$(id).focus()}
    })),
    careLayout:true,interactionProfile:'hannun',policy:{viewport:'manual',initialSheet:'focus',pullRefresh:true},
    workspaceLayout:{accountIconOnly:true,header:document.querySelector('.header-actions'),sidebarExtra:controls,mapInfo,detailActions:actions},
    searchInput:query,history:true,returnKey:'huyanghannun',
    sharedWorkspace:true,shareShared,
    onBack(){
      if(stays.close()||locationHelp.close()||tools.close()||pwa.close())return true
      const report=document.querySelector('.hn-report[open]');if(report){report.close();return true}
      if(closeSupplement?.())return true
      if(closeSavedSync?.())return true
      for(const id of ['compare-dialog','group-detail']){const d=$(id);if(d?.open){d.close();return true}}
      if(filterPopup.isOpen){filterPopup.close();return true}
      if(tray?.isExpanded){tray.collapse();return true}
      if(ui.root.dataset.workspace==='shared'&&!ui.root.querySelector('.hn-detail[open]')){clearSharedView();return true}
      return false
    },
    shareState:()=>({filters:shareFilters()}),shareFilterKeys:['region','district','type','stay','facility'],
    onRefresh:refreshData,
    onSearch:()=>query.dispatchEvent(new Event('input')),
    onWorkspace(next,app,previous){
      if(next!=='search'&&previous.workspace==='search')searchSnapshot=previous
      // Changing mode cancels in-flight searches. Switch before filtering, after capturing the old mode.
      if(next==='saved'&&matchMedia('(max-width:1000px)').matches)app.setMode('list')
      else if(next==='saved')app.setSurface('split')
      if(next==='shared')app.setMode('map')
      workspaceChange(next)
      refreshSavedWorkspace()
      if(next==='search'&&searchSnapshot){
        const saved={...searchSnapshot,workspace:'search',detailId:null}
        saved.controller.scope='query'
        app.restore(saved);searchSnapshot=null
      }
    },
    controls:{
      locate:()=>{$('locate').click()},fit:()=>{$('fit-nationwide').click()},
      plus:()=>zoomBy(1),minus:()=>zoomBy(-1),layers:app=>{if(!mapType())app.toast("지도 유형 변경은 네이버 지도에서 지원됩니다.");app.syncMapType()},
      filter:()=>{filterPopup.open()},search:app=>{app.root.dataset.search="true";query.focus()},
      
      research:()=>{$('research').click()}
    },
    bottomNav:[{icon:'search',label:'휴양림찾기',run:app=>{if(app.root.dataset.workspace==='search')app.setMode('map');else app.setWorkspace('search')}},...destinations],
    title:'휴양림한눈',storage,storageKey:'huyang:pilot:list:v1',
    theme:{primary:'#004541',accent:'#b64c26',sidebar:'clamp(395px,30vw,610px)'},
    menu:[
      ...(document.querySelector('link[rel="canonical"]') ? [
        {icon:'locate',label:'지역별 자연휴양림',run:()=>location.assign('./region/')},
        {icon:'filter',label:'휴양림 이용 FAQ',run:()=>location.assign('./guide/')},
        {icon:'filter',label:'개인정보처리방침 및 계정 삭제 요청',run:()=>location.assign('./privacy.html')}
      ] : []),
      {icon:'bed',label:'맞춤찾기 · 객실 찾기 · 가격 비교',run:()=>stays.open()},
      {icon:'locate',label:'주소로 주변 찾기',run:()=>tools.open(query.value)},
      {icon:'mic',label:'음성으로 검색',run:()=>tools.open('',true)},
      {icon:'refresh',label:'앱 설치 및 업데이트',run:()=>pwa.open()},
      ...destinations,{icon:'search',label:'검색 결과로 돌아가기',run:app=>app.setWorkspace('search')},
      {icon:'refresh',label:'계정 자료 동기화',run(){openSavedSync()}},
      {icon:'filter',label:'검색 필터 열기',run(){filterPopup.open()}},
      {icon:'share',label:'즐겨찾기 공유',run(){shareSaved('favorites')}},
      {icon:'directions',label:'비교함 방문 경로',run(){planSaved('comparison')}},
      {icon:'list',label:'비교표 보기',run(app){if($('compare-open').disabled)app.toast('상세 화면에서 비교할 휴양림을 담아 주세요.');else $('compare-open').click()}},
      ...(location.origin==='https://huyanghannun.softm.net'?[{icon:'list',label:'테스트 계정 로그인',run:openForestTestLogin}]:[]),
      {icon:'fit',label:'전국 지도 보기',run(app){app.setMode('map');$('fit-nationwide').click()}}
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
    decorateSavedCard:(button,{forest:r})=>appendSavedCard(button,{
      name:r.name,address:r.address,
      metrics:[['숙박',r.stayAvailable==='Y'?'가능':r.stayAvailable==='N'?'불가':'정보 없음'],
        ['수용 인원',r.capacity?String(r.capacity)+'명':'정보 없음'],['구분',typeLabel(r)],['거리',distanceLabel(r)||'미설정']],
      tags:[...(matches?.has(r.forestId)?[matches.get(r.forestId).size+'개 객실']:[]),...facilityLabels(r)]
    }),
    cardPhoto:({forest})=>forestPhotos(forest).filter(p=>!p.label.includes("배치도")).map(p=>p.url),
    savedEmptyText:'표시할 휴양림이 없습니다. 검색 조건이나 담은 목록을 확인하세요.',
    savedOrder:{move:(a,b)=>{const saved=reorderSaved(savedKind(),a,b);ui.toast(saved?'담은 순서를 저장했습니다.':'순서 저장 실패 · 현재 화면에서만 유지')}},
    favoriteAction:{selected:({forest})=>favorites.has(forest.forestId),toggle:({forest})=>{const result=changeFavorite(forest);ui.toast(result.message)}},
    rowAction:{selected:({forest})=>comparison.has(forest.forestId),toggle:({forest})=>{const result=changeComparison(forest);ui.toast(result.message)}},
    detail({forest}){
      // The library detaches the slot before navigating to the next item.
      detail.append(body)
      showDetail(forest)
      const catalog=catalogFor(forest,undefined,label=>classifyRoomPhoto(label,photoCategory))
      rooms.replaceChildren()
      if(catalog){
        const ids=matches?.get(forest.forestId)
        if(ids){
          const load=catalog.load
          catalog.title='검색된 객실 사진·정원·요금'
          catalog.load=async()=>{const data=await load();return {...data,items:data.items.filter(item=>ids.has(item.id))}}
        }
        mountDetailCatalog(rooms,catalog)
        rooms.append(navButton('price','이 휴양림 객실 가격 비교',()=>stays.open(forest.name)))
      }
      mountDetailTools(detailTools,{name:forest.name,address:forest.address,officialUrl:forest.officialUrl,photoGrid:true,photos:forestPhotos(forest).map(p=>({...p,category:classifyForestPhoto(p.label,photoCategory)})),onReport:()=>reportFor([forest]),onExpand:()=>host.querySelector('.hn-expand').click(),onStatus:message=>ui.toast(message),onShare:async()=>{const url=createMapShareUrl(location.href,{id:forest.forestId,mode:'map'},{includeCenter:false});openLinkActions(document,{title:forest.name,url})}})
      detailMetrics.replaceChildren()
      for(const [label,value] of [['휴양림 구분',typeLabel(forest)],['수용 인원',forest.capacity?String(forest.capacity)+'명':'정보 없음'],['숙박',forest.stayAvailable==='Y'?'가능':forest.stayAvailable==='N'?'불가':'정보 없음'],['입장료',forest.admissionFee||'정보 없음']]){
        const cell=document.createElement('div');cell.className='hn-metric';const k=document.createElement('small'),v=document.createElement('b');k.append(mapIcon(document,metricIcon(label)),document.createTextNode(label));v.textContent=value;cell.dataset.tone=metricTone(label,value);cell.append(k,v);detailMetrics.append(cell)
      }
      directions.href=navigationLinks({name:forest.name,address:forest.address,point:{lat:forest.latitude,lng:forest.longitude}}).web
      const tel=String(forest.phone??'').replace(/[^\d+]/g,'');phone.hidden=!/^\+?\d{7,15}$/.test(tel)
      if(!phone.hidden)phone.href='tel:'+tel;else phone.removeAttribute('href')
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
  // Keep the permission observer off the visible map control until an explicit request fails.
  const settingsTrigger=document.createElement('button')
  const locationHelp=mountLocationHelp(settingsTrigger,()=>$('locate').click())
  const addressButton=navButton('locate','주소',()=>tools.open(query.value))
  const micButton=navButton('mic','',()=>tools.open('',true))
  for(const [b,label] of [[addressButton,'주소로 주변 찾기'],[micButton,'음성 검색']]){
    b.title=label;b.setAttribute('aria-label',label);b.className='forest-search-tool'
    query.parentElement.insertBefore(b,query.parentElement.querySelector('[type=submit]'))
  }
  workspace.hidden=true
  new MutationObserver(()=>ui.syncMapType()).observe($('map-provider'),{attributes:true,attributeFilter:['data-state']})
  const root=ui.root
  for(const [id,label] of [['region','지역'],['sort','정렬']]){
    const shortcut=navButton(id==='region'?'locate':'list',label,()=>{filterPopup.open(shortcut);$(id).focus()})
    shortcut.classList.add('forest-quick')
    filterBar.insertBefore(shortcut,id==='region'?stayButton:null)
  }
  // Preserve the same controls, listeners and field state across list/map changes.
  const phoneLayout=matchMedia('(max-width:1000px)')
  function placeListControls(){
    if(!phoneLayout.matches)return
    if(root.dataset.mode==='list'){
      root.querySelector('.hn-header').append(controls)
    }else if(root.contains(controls))host.before(controls)
  }
  new MutationObserver(placeListControls).observe(root,{attributes:true,attributeFilter:['data-mode']})
  phoneLayout.addEventListener('change',placeListControls)
  placeListControls()
  const field=(id,label)=>({source:$(id),label})
  const layout=mountResultLayout(ui,{
    regions:[field('region','시·도'),field('district','시·군·구')],
    type:field('type','휴양림 구분'),sort:field('sort','결과 정렬'),
    actions:[
      {workspace:'search',icon:'search',label:'휴양림찾기',run:()=>ui.setWorkspace('search')},
      ...destinations,
      {icon:'filter',label:'맞춤찾기',run:()=>stays.open()}
    ],
    toggle:{label:'숙박 가능',checked:()=>$('stay').value==='yes',run:()=>{
      const input=$('stay');input.value=input.value==='yes'?'':'yes';input.dispatchEvent(new Event('change',{bubbles:true}))
    }},
    comparison:{label:()=>'담은 비교함 '+comparison.size+'곳 보기',count:()=>comparison.size,run:()=>$('compare-open').click()},
    locate:{icon:'locate',label:'내 위치로 찾기',run:()=>$('locate').click()},
    share:()=>root.dataset.workspace==='saved'?shareSaved(savedKind()):ui.share(true),
    columns:['휴양림명 · 주소','숙박','수용 인원','구분','거리','담기']
  })
  const summary=mountFilterSummary(controls,{triggers:[filters,root.querySelector('[data-action=filter]')],reset:resetFilters})
  filterBar.after(summary.root)
  const overlay=mountFilterSummary(root,{reset:resetFilters})
  overlay.root.classList.add('forest-map-chips')
  tray=mountCompareTray(root,{care:true,onRoute:()=>planSaved('comparison'),onReport:comparisonReport,onOpen:()=>{
    if(matchMedia('(max-width:1000px) and (max-height:500px)').matches)tray.collapse()
    $('compare-open').click()
  },onClear:async()=>{if(await ui.confirm('비교함을 비울까요?'))$('compare-clear').click()}})
  tray.update(comparisonItems())
  savedWorkspace=mountSavedWorkspace(controls,{
    savedCards:true,mapRoot:root,label:'담은휴양림',
    onClear:async()=>{if(await ui.confirm('비교함을 비울까요?'))$('compare-clear').click()},
    collections:destinations.map(({collection:key,label})=>({key,label})),
    onCollection:kind=>enterSaved(ui,kind),
    onFind:()=>ui.setWorkspace('search'),onCompare:()=>$('compare-open').click(),
    onReport:comparisonReport,onSync:openSavedSync,onShare:()=>shareSaved(savedKind()),onRoute:()=>planSaved(savedKind())
  })
  sharedWorkspace=mountSavedWorkspace(controls,{label:'선택 휴양림',onFind:()=>ui.setWorkspace('search'),onCompare:compareShared,onShare:shareShared,onRoute:routeShared,empty:'확인할 휴양림이 없습니다.'})
  routeBanner=document.createElement('div');routeBanner.className='hn-route-banner';routeBanner.hidden=true;const routeLabel=document.createElement('span'),routeEdit=document.createElement('button'),back=document.createElement('button');routeEdit.type=back.type='button';routeEdit.textContent='방문 순서';routeEdit.onclick=routeShared;back.textContent='검색 복귀';back.onclick=clearSharedView;const routePdf=document.createElement('button');routePdf.type='button';routePdf.className='forest-route-report';routePdf.textContent='경로 보고서';routePdf.onclick=routeReport;routeBanner.append(routeLabel,routeEdit,routePdf,back);root.querySelector('.hn-stage').append(routeBanner)
  function refreshSavedWorkspace(){
    const selected=savedKind(),counts={comparison:comparisonItems().length,favorites:favorites.size}
    mapTitle.textContent=root.dataset.workspace==='saved'?(selected==='favorites'?'즐겨찾기 ':'비교함 ')+counts[selected]+'곳':'전국 자연휴양림 지도'
    savedWorkspace?.update({active:root.dataset.workspace==='saved',selected,counts,
      briefing:selected==="comparison"?savedBriefing():null,savedCount:counts[selected],compareCount:counts.comparison,
      emptyText:selected==='comparison'?'검색 결과의 + 버튼으로 비교할 휴양림을 담아 주세요.':'목록에서 하트를 눌러 즐겨찾기에 추가하세요.'})
    const savedNav=root.querySelector('.hn-result-nav button:nth-child(2)')
    if(savedNav)savedNav.dataset.count=String(counts.favorites)
    const compareNav=root.querySelector('.hn-result-nav button:nth-child(3)')
    if(compareNav)compareNav.dataset.count=String(counts.comparison)
    const state=sharedState(),active=root.dataset.workspace==='shared',ids=state.collection?.ids??[];
    sharedWorkspace?.update({active,savedCount:ids.length,compareCount:state.collection?.kind==='comparison'?ids.length:0})
    if(routeBanner){routeBanner.hidden=!active;routeLabel.textContent=state.plan?'방문 '+state.plan.stops.length+'곳 · '+visitRouteSummary(state.plan):'공유 목록 '+ids.length+'곳';routeEdit.hidden=ids.length<2;routeBanner.querySelector('.forest-route-report').hidden=!state.plan}
  }
  refreshSavedWorkspace()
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
    receiveRooms:stays.receive,
    openLocationSettings(){locationHelp.setDenied(true);settingsTrigger.click()},
    locationToast:message=>ui.toast(message),
    refreshCompareTray:()=>{tray.update(comparisonItems());refreshSavedWorkspace()},
    refreshSavedWorkspace,
    openSharedWorkspace(){ui.setWorkspace('shared');ui.setMode('map');ui.setSheet('focus');refreshSavedWorkspace()},
    returnToSearch(){ui.setWorkspace('search')},
    focusCurrentLocation(){ui.closeDetail();ui.setMode('map')},
    finishInitialization(ok){ui.syncMapType();finishInitialization(ok)},
    select:id=>ui.controller.select(id,'marker'),
    restoreShared(state){if(!state)return;ui.syncMapType();ui.setMode(state.mode);ui.setView(state.listView);if(state.id)ui.controller.select(state.id,'marker')},
    sync(rows,matched,chips){
      layout.update(rows.length,[['휴양림',rows.length+'곳'],['시·군·구',new Set(rows.map(r=>districtName(r.address)).filter(Boolean)).size+'개'],['숙박 가능',rows.filter(r=>r.stayAvailable==='Y').length+'곳'],['국립',rows.filter(r=>classify(r)==='national').length+'곳']])
      matches=matched
      if(matches)chips.push({label:'객실 검색 '+matches.size+'곳',remove:()=>applyRooms(null)})
      summary.update(chips);overlay.update(chips)
      const same=rows.length===catalog.length && rows.every((r,i)=>r.forestId===catalog[i].forestId)
      catalog=rows
      tray.update(comparisonItems())
      refreshSavedWorkspace()
      ui.refreshRowActions()
      if(restoringAccount)return
      // Updating a saved flag must preserve the open detail and its return target.
      if(same && root.querySelector('.hn-detail').open){
        root.querySelectorAll('.hn-row em').forEach((el,i)=>{el.textContent=badge(rows[i])})
        return
      }
      ui.search({text:query.value},{scope:root.dataset.workspace==='search'?'query':'saved'})
    }
  }
}
