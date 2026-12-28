const fixtureForest = {
  forestId:'T01',name:'시험 휴양림',region:'경기',address:'경기도 안양시',
  managementType:'국립',stayAvailable:null,facilities:'숲속의 집 · 산책로',
  latitude:37.39,longitude:126.96
};
window.detailFixture={
  ready:()=>Boolean(pilot),root:'.forest-detail-body',scroller:()=>$('detail-fields').closest('.hn-content') || detail,
  badge:'#detail-summary > span',target:'#detail-reservation a',
  expected:[['#detail-summary','숙박 정보 없음'],['#detail-reservation','확인 필요']],
  async open(){
    rows=[fixtureForest];
    ready=true;
    render();
    await new Promise(resolve=>requestAnimationFrame(resolve));
    pilot.select(fixtureForest.forestId);
  },
  refresh(){showDetail({...fixtureForest,operator:'시험 관리소'});}
};
