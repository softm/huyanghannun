import {buildEntityPages} from './entity/route.mjs';
import {existsSync} from 'node:fs';
import {join} from 'node:path';
import {buildEntityRoute} from './entity/route.mjs';
import {createSite,groupRegions,esc,link} from './seo-library.mjs';
const base='https://huyanghannun.softm.net/';
const source='https://www.foresttrip.go.kr/';
export async function buildSeo(out,rows,version){
  const site=createSite({out,base,name:'휴양림한눈',icon:'icon.svg',footer:link(source,'숲나들e')+' · '+link(base+'guide/','이용 FAQ')});
  const summary='전국 자연휴양림의 주소와 숙박 시설 정보를 지역별로 살펴보고 공식 안내를 확인하세요.';
  const groups=groupRegions(rows,r=>r.region.trim()).sort(([a],[b])=>a.localeCompare(b,'ko'));
  const root=['region/','지역별 자연휴양림'];
  const route=region=>'region/'+region+'/';
  await site.page(...root,summary,site.list(groups.map(([area,list])=>[route(area),`${area} ${list.length}곳`]))+link(base,'전국 지도 보기'));
  for(const [area,list] of groups){
    const entries=list.map(r=>{
      let url=base;
      try{
        const u=new URL(r.officialUrl);
        if(u.protocol==='https:'&&!u.username&&!u.password) url=u.href;
      }catch{ /* 공식 URL이 없는 경우 지도 연결 */ }
      return {name:r.name,url,address:r.address,stay:r.stayAvailable==='Y'};
    }).sort((a,b)=>a.name.localeCompare(b.name,'ko'));
    const desc=`${area} 자연휴양림 ${list.length}곳 중 숙박 가능으로 등록된 곳은 ${entries.filter(r=>r.stay).length}곳입니다. 실제 예약 가능 여부는 운영기관에서 확인하세요.`;
    const body='<ul>'+entries.map(r=>`<li>${link(r.url,r.name)}${r.stay?' · 숙박 시설 있음':''}<br>${esc(r.address||'주소 미제공')}</li>`).join('')+
      '</ul><p>자료 버전 '+esc(version)+'</p>'+link(base,'휴양림 지도 및 객실 비교');
    await site.page(route(area),area+' 자연휴양림',desc,body,[root],[{'@type':'ItemList',itemListElement:entries.map(({name,url},i)=>({'@type':'ListItem',position:i+1,name,url}))}]);
  }
  await site.faqPage({route:'guide/',title:'자연휴양림 이용 FAQ',description:'숙박 시설을 찾고 예약 전 확인할 사항을 안내합니다.',intro:site.list([root]),entries:[
    ['숙박 시설이 있으면 오늘 예약할 수 있나요?','숙박 시설 유무와 날짜별 잔여 객실은 다릅니다. 숲나들e 또는 휴양림 공식 홈페이지에서 방문 날짜와 인원을 선택해 확인하세요.'],
    ['객실 가격은 어떻게 비교하나요?','지도 메뉴에서 객실·가격 비교를 열어 같은 정원과 이용 시기를 기준으로 살펴보세요. 최종 요금은 예약 화면에서 확인하세요.'],
    ['방문 전 무엇을 확인하나요?','운영기관 공지에서 휴장일, 입실 시간, 주차 요금, 바비큐 및 반려동물 관련 이용 규정을 확인하세요.']
  ]});
  console.log('SEO',await site.finish({summary,links:[['','지도'],root,['guide/','이용 FAQ'],[source,'숲나들e']],note:'공공데이터 기반 시설 안내입니다. 실시간 예약 현황은 제공하지 않습니다.'}));
  if(existsSync(join(out,'index.html')))await buildEntityRoute(out,'#287342',base)
  await buildEntityPages(out,base)
}
