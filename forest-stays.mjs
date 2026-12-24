import {loadFavorites,saveFavorites} from './forest-discovery.mjs'
import {mountFilterSummary,createMediaCard,mountFieldDialog,renderComparisonTable} from './shared/index.mjs'
import {roomRows,findRooms,money,seasons} from './forest-rooms.mjs'

export function mountStays(getRows,apply){
 const key='huyang:favorite-rooms:v1'
 let storage
 try{storage=window.localStorage}catch{}
 const saved=loadFavorites(storage,key)
 let only=false,dirty=false

 const el=(tag,text)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;return e}
 const button=(text,fn)=>{const b=el('button',text);b.type='button';b.onclick=fn;return b}
 const today=()=>new Date(Date.now()+32400000).toISOString().slice(0,10)
 const panel=mountFieldDialog(document,{title:'객실 찾기 · 가격 비교',fields:[
   {key:'keyword',label:'휴양림·지역·객실명',placeholder:'전국 전체',type:'search'},
   {key:'kind',label:'객실 유형',options:[['','전체 유형']]},
   {key:'people',label:'숙박 인원 (명)',type:'number',min:1,step:1,placeholder:'전체'},
   {key:'budget',label:'1박 최대 예산 (원)',type:'number',min:1,step:1,placeholder:'제한 없음'},
   {key:'season',label:'가격 기준',options:seasons.map((s,i)=>[i,s])},
   {key:'date',label:'입실 희망일 (선택)',type:'date',min:today()}
 ],submitLabel:'조건으로 찾기',onSubmit:values=>{dirty=true;search(values)}})
 const {dialog,inputs,content,submit}=panel
 dialog.classList.add('forest-stays')
 dialog.onkeydown=e=>{if(e.key==='Escape')e.stopPropagation()}
 const status=el('p'),list=el('div'),table=el('div'),selection=el('div'),notice=el('p')
 status.setAttribute('role','status');notice.setAttribute('role','status')
 const chosen=new Map()
 let rows,results=[],params={},limit
 const reset=button('조건 초기화',()=>{only=false;submit.form.reset();submit.form.requestSubmit()})
 const compare=button('비교표 보기',()=>table.scrollIntoView({block:'nearest'}))
 list.className='stay-grid';selection.className='stay-actions'
 const favorites=button('즐겨찾기만',()=>{only=!only;submit.form.requestSubmit()})
 const map=button('지도·목록 보기',()=>{dirty=true;panel.close()})
 dialog.addEventListener('close',()=>{if(dirty&&rows)apply(results);dirty=false})
 selection.append(compare,favorites,map)
 content.append(el('p','전국 객실의 최대 인원과 선택한 요금 기준으로 검색합니다. 기준 인원 초과 시 추가 요금이 있을 수 있습니다. 희망일은 조건 복사에만 사용합니다. 숲나들e에서 날짜를 다시 선택하고 성수기·휴일 요금과 빈 객실을 확인하세요.'),selection,table,notice,status,list)
 const summary=mountFilterSummary(content,{triggers:[submit],reset:()=>reset.click()})
 content.prepend(summary.root)
 function search(values){
   if(!rows)return
   const chips=[]
   for(const k of ['keyword','kind','people','budget','season']){
     const val=values[k]
     if(!val||k==='season'&&val==='0')continue
     const label=k==='people'?val+'명':k==='budget'?money(+val)+' 이하':k==='season'?seasons[val]:val
     chips.push({label,remove:()=>{inputs[k].value=k==='season'?'0':'';submit.form.requestSubmit()}})
   }
   if(only)chips.push({label:'객실 즐겨찾기',remove:()=>favorites.click()})
   summary.update(chips)
   params=values;limit=20;results=findRooms(only?rows.filter(r=>saved.has(r.id)):rows,values);notice.textContent=''
   status.textContent=results.length+'개 객실 · '+seasons[params.season]+' 낮은 가격순 · 실시간 공실 미확인'
   render()
 }
 function render(){
   favorites.textContent='★ 즐겨찾기만 ('+saved.size+')'
   favorites.setAttribute('aria-pressed',String(only))
   map.textContent='지도·목록 보기 ('+new Set(results.map(r=>r.code)).size+'곳)'
   compare.textContent='비교표 보기 ('+chosen.size+'/4)'
   compare.disabled=!chosen.size
   table.hidden=!chosen.size
   if(chosen.size)renderComparisonTable(table,{items:[...chosen.values()],name:r=>r.name,badge:r=>r.forest.name,
     fields:[{label:'유형',value:r=>r.kind},{label:'기준 / 최대',value:r=>r.standard+'명 / '+r.max+'명'},
       ...seasons.map((label,i)=>({label,value:r=>money(r.fees[i])})),{label:'수집일',value:r=>r.checked}],
     onRemove:id=>{chosen.delete(id);render()}})
   list.replaceChildren()
   for(const r of results.slice(0,limit)){
     const favorite=button(saved.has(r.id)?'★ 저장됨':'☆ 즐겨찾기',()=>{
       if(saved.has(r.id))saved.delete(r.id);else saved.add(r.id)
       const ok=saveFavorites(storage,saved,key)
       if(only){dirty=true;search(params)}
       else{
         favorite.textContent=saved.has(r.id)?'★ 저장됨':'☆ 즐겨찾기'
         favorite.setAttribute('aria-pressed',String(saved.has(r.id)))
         favorites.textContent='★ 즐겨찾기만 ('+saved.size+')'
       }
       notice.textContent=ok?'이 기기의 객실 즐겨찾기를 변경했습니다.':'이 기기에 저장하지 못했습니다. 현재 화면에만 적용됩니다.'
     })
     favorite.setAttribute('aria-pressed',String(saved.has(r.id)))
     favorite.dataset.favoriteRoom=r.id
     const locate=button('지도에서 보기',()=>{dirty=false;panel.close();apply([r])})
     const toggle=button(chosen.has(r.id)?'비교 해제':'비교 담기',()=>{
       if(chosen.has(r.id))chosen.delete(r.id)
       else if(chosen.size<4)chosen.set(r.id,r)
       else{notice.textContent='최대 4개까지 비교할 수 있습니다.';notice.scrollIntoView({block:'nearest'});return}
       notice.textContent='';const top=dialog.scrollTop;render();dialog.scrollTop=top
       list.querySelector('[data-room="'+CSS.escape(r.id)+'"]')?.focus({preventScroll:true})
     })
     toggle.dataset.room=r.id;toggle.setAttribute('aria-pressed',String(chosen.has(r.id)))
     const official=el('a','숲나들e에서 날짜 선택 ↗')
     official.href='https://www.foresttrip.go.kr/indvz/main.do?hmpgId='+r.code
     official.target='_blank';official.rel='noopener noreferrer'
     const copy=button('조건 복사',async()=>{
       const text=[r.forest.name,r.kind,r.name,inputs.date.value,inputs.people.value&&inputs.people.value+'명'].filter(Boolean).join(' · ')
       try{await navigator.clipboard.writeText(text);copy.textContent='복사 완료'}catch{window.prompt('검색 조건을 복사하세요.',text)}
     })
     list.append(createMediaCard(document,{title:r.forest.name+' · '+r.name,
       image:r.image,alt:r.name+' 객실 사진',fallback:'등록된 객실 사진 없음',
       subtitle:r.kind+' · 기준 '+r.standard+'명 / 최대 '+r.max+'명 · '+r.checked+' 수집',
       value:money(r.fees[params.season]),actions:[favorite,toggle,locate,copy,official]}))
   }
   if(results.length>limit)list.append(button('20개 더 보기',()=>{limit+=20;render()}))
 }
 const retry=button('다시 불러오기',load)
 content.append(retry)
 async function load(){
   retry.hidden=true;submit.disabled=true;status.textContent='객실 정보를 불러오는 중…'
   try{
     rows=await roomRows(getRows())
     for(const k of [...new Set(rows.map(r=>r.kind))].sort((a,b)=>a.localeCompare(b,'ko')))inputs.kind.append(new Option(k,k))
     submit.disabled=false;if(dialog.open)search(Object.fromEntries(new FormData(submit.form)))
   }catch{status.textContent='객실 정보를 불러오지 못했습니다.';retry.hidden=false}
 }
 return {close:panel.close,open(keyword){
   inputs.date.min=today();if(keyword!==undefined){only=false;inputs.keyword.value=keyword}
   dirty=false;panel.open();dialog.scrollTop=0
   if(rows)search(Object.fromEntries(new FormData(submit.form)))
   else if(!submit.disabled||!retry.hidden)load()
 }}
}
