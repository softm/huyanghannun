import {roomRows,roomMetricFor,seasons,money} from './forest-rooms.mjs'
import {forestPhotos} from './forest-photos.mjs'
import {facilityLabels,reservationLink} from './forest-discovery.mjs'
import {typeLabel} from './forest-state.mjs'
import {navigationLinks} from './shared/navigation.mjs'

export function connect({mountEntityWorkspace,metric,badge,group,row,link},
  {ui,favorites,comparison,changeFavorite,changeComparison,distanceLabel}){
  const list=ui.root.querySelector('.hn-list'),dialog=ui.root.querySelector('.hn-detail')
  let index=new Map(),active=null,revision=0,season=0,selection
  function describe(r,full){
    const id=r.forestId
    const rooms=[...(index.get(id)?.values()||[])].filter(room=>!active||active.get(id)?.has(room.id))
    const stats=selection?.([id])||roomMetricFor(rooms,season)([id])
    const photos=forestPhotos(r)
    const cover=rooms.find(room=>room.image)
    if(!photos.length&&cover)photos.push({url:cover.image,label:'객실 · '+cover.name})
    const summary={title:r.name,category:typeLabel(r),address:r.address,photos,
      selected:dialog.open&&list.querySelector('.hn-row[aria-current=true]')?.dataset.id===id,
      favorite:favorites.has(id),compared:comparison.has(id),
      metrics:[metric('price','최저 1박',stats?.value,seasons[season]),
        metric('rooms',active?'조건 일치':'등록 객실',stats?.count),metric('capacity','객실 최대',stats?.capacity)],
      badges:[badge(typeLabel(r)),badge(r.stayAvailable==='Y'&&'숙박 가능','positive'),
        badge(rooms[0]?.kind),...facilityLabels(r).map(label=>badge(label))]}
    if(!full)return summary
    const reservation=reservationLink(r),phone=String(r.phone||'').replace(/[^+0-9]/g,'')
    const nav=navigationLinks({name:r.name,address:r.address,point:{lat:r.latitude,lng:r.longitude}}).web
    const prices=rooms.filter(item=>Number.isSafeInteger(item.fees[season])&&item.fees[season]>0)
    return {...summary,sections:[
      group('home','홈','시설과 이용 안내',[row('관리 기관',r.operator),row('문의 전화',r.phone),
        row('시설',r.facilities),row('입장료',r.admissionFee),row('예약 경로',reservation.label)],
        seasons[season]+' 기준 · 등록 객실은 실시간 잔여 객실과 다릅니다.'),
      group('rooms','객실','객실별 정원',rooms.map(item=>row(item.name,item.kind+' · 최대 '+item.max+'명'))),
      group('fees','요금',seasons[season]+' 1박 요금',prices.length?rooms.map(item=>row(item.name,item.fees[season]>0?money(item.fees[season]):'미확인')):[]),
      group('location','위치','방문 안내',[row('소재지',r.address),row('직선거리',distanceLabel(r))])
    ],actions:[link('전화','phone','tel:'+phone),link('길찾기','directions',nav),
      link(reservation.specific?'숲나들e':'통합 검색','external',reservation.href,true)]}
  }
  const view=mountEntityWorkspace({list,dialog,primary:'.hn-row',key:r=>r.forestId,describe,
    change:(kind,r)=>ui.toast((kind==='favorite'?changeFavorite(r):changeComparison(r)).message),
    close:()=>ui.closeDetail(),shortcuts:[
      {label:'객실 사진·정원',selector:'.hn-detail-catalog',icon:'list'},
      {label:'객실 가격 비교',selector:'[data-room-compare]',icon:'price',click:true},
      {label:'주소 복사',selector:'[aria-label="주소 복사"]',icon:'copy',click:true},
      {label:'공유',selector:'.hn-detail-tool-bar [aria-label="공유"]',icon:'share',click:true},
      {label:'보고서',selector:'.hn-detail-tool-bar [aria-label="보고서"]',icon:'report',click:true},
      {label:'공식 홈페이지',selector:'.hn-detail-tool-bar a',icon:'external',click:true}
    ],more:'객실 사진 · 가격 비교 · 시설 상세'})
  return {...view,
    filter(matches,metric){
      active=matches
      selection=metric
      season=metric?.season??0
    },
    async load(rows,dataset){
      const ticket=++revision
      index=new Map()
      try{
        const data=await roomRows(rows,dataset)
        if(ticket!==revision)return
        for(const room of data){
          const id=room.forest.forestId
          if(!index.has(id))index.set(id,new Map())
          index.get(id).set(room.id,room)
        }
      }catch{if(ticket!==revision)return}
      view.refresh()
    }}
}
