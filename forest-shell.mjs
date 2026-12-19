import {filterForests,regionOptions,categoryCounts,classify,typeLabel,types,safeWebUrl,nationalCode} from './forest-state.mjs';
import {loadSnapshot} from './forest-data.mjs';
import {loadSdk,createForestMap} from './forest-map.mjs';
import {createPreviewMap} from './forest-preview-map.mjs';
import {config} from './forest-config.mjs';

const $=id=>document.getElementById(id);
const map=$('map'),list=$('list'),query=$('query'),region=$('region'),type=$('type'),status=$('status'),dataStatus=$('data-status'),detail=$('detail'),groupDialog=$('group-detail');
let rows=[],filtered=[],adapter,selectedId=null,bounds=null,activeBounds=null,ready=false;
const countText=n=>n.toLocaleString('ko-KR')+'건';
const text=(tag,value,cls)=>{const e=document.createElement(tag);e.textContent=value;if(cls)e.className=cls;return e;};
function value(v){return v==null||String(v).trim()===''?'공개 데이터 없음':String(v);}
function chip(r){const e=text('span',typeLabel(r),'type-chip');e.dataset.type=classify(r);return e;}
function rowButton(r,handler=()=>select(r,true)){
  const e=document.createElement('button');e.type='button';e.className='forest-row';e.dataset.id=r.forestId;
  e.setAttribute('aria-pressed',String(selectedId===r.forestId));e.append(chip(r),text('strong',r.name),text('small',value(r.address)));
  e.addEventListener('click',handler);return e;
}
function populateFilters(){
  const counts=categoryCounts(rows);type.replaceChildren();
  for(const [key,label] of types){const opt=new Option(label+' ('+(key?counts[key]:rows.length)+')',key);if(key==='unknown'&&!counts[key])continue;type.add(opt);}
  region.replaceChildren(new Option('전체 지역 ('+rows.length+')',''));
  for(const [name,count] of regionOptions(rows))region.add(new Option(name+' ('+count+')',name));
}
function syncSelection(scroll=false){
  for(const e of list.querySelectorAll('.forest-row')){
    const active=e.dataset.id===selectedId;e.setAttribute('aria-pressed',String(active));
    if(active&&scroll){const a=e.getBoundingClientRect(),b=list.getBoundingClientRect();if(a.top<b.top||a.bottom>b.bottom)list.scrollTop+=a.top-b.top-list.clientHeight/3;}
  }
}
function render(){
  if(!ready)return;
  filtered=filterForests(rows,{q:query.value,region:region.value,type:type.value,bounds:activeBounds});
  if(selectedId&&!filtered.some(r=>r.forestId===selectedId)){selectedId=null;if(detail.open)detail.close();}
  const frag=document.createDocumentFragment();
  for(const r of filtered)frag.append(rowButton(r));
  if(!filtered.length)frag.append(text('p','검색 조건에 맞는 휴양림이 없습니다.','empty'));
  list.replaceChildren(frag);
  status.textContent='휴양림 '+countText(filtered.length)+' / '+countText(rows.length);
  $('list-count').textContent=countText(filtered.length);
  $('area-status').textContent=activeBounds?'지도 영역 적용 중':'';
  $('clear-area').hidden=!activeBounds;
  adapter?.render(filtered,selectedId);
}
function addField(dl,label,v){dl.append(text('dt',label),text('dd',value(v)));}
function link(parent,href,label){const a=text('a',label);a.href=href;if(!href.startsWith('tel:')){a.target='_blank';a.rel='noopener noreferrer';}parent.append(a);}
function showDetail(r){
  $('detail-name').textContent=r.name;$('detail-address').textContent=value(r.address);
  $('detail-type').textContent=typeLabel(r);$('detail-type').dataset.type=classify(r);
  const dl=$('detail-fields');dl.replaceChildren();
  for(const [label,v] of [
    ['원본 소유 구분',r.managementType],['관리기관',r.operator],['전화번호',r.phone],
    ['주요 시설',r.facilities],['입장료',r.admissionFee],['숙박 가능',r.stayAvailable==='Y'?'가능':r.stayAvailable==='N'?'불가':r.stayAvailable],
    ['수용 인원',r.capacity],['면적',r.area],['데이터 기준일',r.referenceDate],
    ['기관코드',nationalCode(r)],['데이터 출처',r.source]
  ]) addField(dl,label,v);
  const links=$('detail-links');links.replaceChildren();
  const phone=String(r.phone??'').replace(/[^\d+]/g,'');
  if(/^\+?\d{7,15}$/.test(phone))link(links,'tel:'+phone,'전화하기');
  const official=safeWebUrl(r.officialUrl);if(official)link(links,official,'공식 홈페이지');
  const coordinate=safeWebUrl(r.coordinateSource);if(coordinate&&coordinate!==official)link(links,coordinate,'공식 위치 정보');
  if(!detail.open)detail.showModal();
}
function select(r,focus){
  selectedId=r.forestId;adapter?.select(r,{focus});adapter?.render(filtered,selectedId);syncSelection(true);showDetail(r);
}
function onBounds(b){bounds=b;$('research').disabled=!ready;}
function onGroup(group){
  const box=$('group-list');box.replaceChildren();
  $('group-title').textContent=group.length+'개 휴양림';
  for(const r of group)box.append(rowButton(r,()=>{groupDialog.close();select(r,false);}));
  if(!groupDialog.open)groupDialog.showModal();
}
$('detail-close').onclick=()=>detail.close();$('group-close').onclick=()=>groupDialog.close();
$('research').onclick=()=>{if(bounds){activeBounds=[...bounds];render();}};
$('clear-area').onclick=()=>{activeBounds=null;render();};
query.addEventListener('input',render);region.addEventListener('change',render);type.addEventListener('change',render);
$('clear').onclick=()=>{query.value='';region.value='';type.value='';activeBounds=null;selectedId=null;adapter?.reset();render();};
const modes=['both','list','map'];
$('toggle').onclick=()=>{const host=$('workspace'),next=modes[(modes.indexOf(host.dataset.mode)+1)%modes.length];host.dataset.mode=next;$('toggle').textContent={both:'목록만 보기',list:'지도만 보기',map:'함께 보기'}[next];if(next!=='list')requestAnimationFrame(()=>adapter?.resize());};
async function initializeMap(){
  if(config.naverMapKey){
    try{await loadSdk(config.naverMapKey);adapter=createForestMap(map,r=>select(r,false),onBounds,onGroup);$('map-provider').textContent='네이버 지도';return;}catch(e){console.warn('네이버 지도 연결 실패',e);}
  }
  adapter=createPreviewMap(map,r=>select(r,false),onBounds,onGroup,config.previewTiles);
  $('map-provider').textContent=config.naverMapKey?'네이버 연결 실패 · 지도 미리보기':'지도 미리보기 (OSM)';
}
async function main(){
  // Controls become useful immediately after the verified snapshot loads, independently of the SDK.
  const mapTask=initializeMap().catch(e=>{map.textContent='지도 연결 실패 · 목록으로 검색할 수 있습니다';console.warn(e);});
  try{
    const data=await loadSnapshot(config.dataset);rows=data.rows;ready=true;
    dataStatus.textContent=(data.offline?'오프라인 · ':'')+'검증 데이터 '+countText(rows.length);
    dataStatus.title='Worker '+data.manifest.dataVersion+' · '+data.manifest.generatedAt;
    document.body.dataset.dataVersion=data.manifest.dataVersion;
    populateFilters();render();
  }catch(e){
    dataStatus.textContent='데이터 확인 실패';status.textContent='데이터 연결 실패';
    $('data-error').hidden=false;$('data-error').textContent=e.message;
  }
  await mapTask;if(ready){$('research').disabled=!bounds;render();}
}
main();
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(e=>console.warn('PWA 등록 실패',e));
