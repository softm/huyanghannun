# 휴양림 객실 연동 및 지도 웹 점검 · 2026-12-24

## 객실

공통 0.4.15 d0ad056e의 mountDetailCatalog에서 상세를 펼칠 때 기관별 JSON을 조회한다. 수집기 f47273eb의 첫 배포는 기관 코드 115개와 웹 시설 ID 127개를 연결한다. 같은 기관의 복수 ID가 있으므로 기관 단위로 집계했다. 객실 2,925개, 사진 경로가 있는 객실 2,837개, 상세 정원·요금 156개. 사진 4,113건은 객실별 연결 수로 중복 URL과 원격 오류가 있을 수 있다. 이후 수집 현황은 [수집기](https://github.com/softm/huyanghannun-worker/actions/workflows/rooms.yml)를 확인한다.

숲나들e 숙박 목록의 최대인원·면적 원문과 상세의 기준·최대 인원을 구별한다. 요금은 네 종류를 모두 해석한 경우만 노출하고 실제 결제 금액이나 공실을 추정하지 않는다. 상세 실패 시 같은 상품의 직전 상세와 수집일을 유지한다. 호스트가 명칭과 기관 코드 및 사진 경로를 제한한다. 복구는 이 웹 PR을 revert하고 7a548ad6과 공통 6c615226 고정본으로 재배포한다. 데이터 문제는 해당 수집 커밋만 별도 복구한다.

## 지도 웹 적용

[기존 조사표](map-adoption-20261224.md)의 웹 후보 19개를 대상으로 다시 조회했다. 안드로이드와 서버 모듈의 버전은 지도 웹 적용 수에 포함하지 않았다. 기준은 0.4.14의 78개 공개 API이며 0.4.15는 카탈로그 하나를 추가한다. 표의 두 기호는 루트 package.json 및 index.html 순서로 – 는 직접 참조 문자열 미검출, ? 는 파일 미확인이다. pilot/library.json의 고정 버전을 별도로 확인했다. 빌드 결과물과 하위 디렉터리까지 포함한 미사용 판정은 아니다.

| 저장소 | 점검 main | 루트 | 지도 공통 pin | 단계 및 보존·점검 범위 |
|---|---|---|---|---|
| [dolbomhannun](https://github.com/softm/dolbomhannun/tree/3cdf6756b9da7ab74be1dd5c7caf5b3cda661bd2) | 3cdf6756 | – / – | 미확인 | 기준 원본 유지 |
| [huyanghannun](https://github.com/softm/huyanghannun/tree/7a548ad627da223ce02296bec53234c94fe94464) | 7a548ad6 | ? / – | 0.4.14 → 이번 PR 0.4.15 | 선행 적용 · 예약과 숲나들e 자료 |
| [evchargingstation](https://github.com/softm/evchargingstation/tree/c7ca60a4050f5d981790ae42dc13b8fcda86109b) | c7ca60a4 | – / ? | 미확인 | 1 · 커넥터·요금 및 실시간 상태 |
| [hydrogenstation](https://github.com/softm/hydrogenstation/tree/857466b5898ceefd1d9873aff88e7aa6287b42e7) | 857466b5 | – / ? | 미확인 | 2 · 가격과 영업 상태 |
| [matjiphannun](https://github.com/softm/matjiphannun/tree/71485a68cb6d842b62bf090565021064b26cfbfe) | 71485a68 | – / – | 미확인 | 2 · TOP5와 방문 기록 |
| [dementia-care-map](https://github.com/softm/dementia-care-map/tree/2f18e65c6530f4abbec52e11aec4390ea897eb57) | 2f18e65c | – / ? | 미확인 | 3 · 기관 분류와 위치 |
| [softm.tojihannun](https://github.com/softm/softm.tojihannun/tree/3345e6a8a0d295f24e9216114c83ad9abc4b6342) | 3345e6a8 | – / – | 미확인 | 3 · VWorld 구역계 및 거래 |
| [softm.tojiiyonghannun](https://github.com/softm/softm.tojiiyonghannun/tree/0377bac4c67284f5420812003b807b4d3f0ef82a) | 0377bac4 | – / – | 미확인 | 3 · 지적도와 용도지역 |
| [softm.auctionhannun](https://github.com/softm/softm.auctionhannun/tree/484254511682b8a992b9590b76dba02b14d9f5f7) | 48425451 | – / – | 미확인 | 3 · 경매 지도·사건 기록 |
| [juyuhannun](https://github.com/softm/juyuhannun/tree/9fcf9b36015adb974203876b98b7559f3658deb6) | 9fcf9b36 | – / ? | 미확인 | 3 · 정적 지도 먼저, 주행 모드 격리 |
| [weatherhannun](https://github.com/softm/weatherhannun/tree/da7c7050d9c8f3301c28a9d94446c07420f7372a) | da7c7050 | – / – | 미확인 | 3 · Leaflet 기상 레이어·알림 |
| [gilchatgihannun](https://github.com/softm/gilchatgihannun/tree/eb1aecf77d643471aa4c70ca76c4b2f32c96110d) | eb1aecf7 | – / – | 미확인 | 3 · MapLibre 경로 보존 |
| [medicalpricehannun](https://github.com/softm/medicalpricehannun/tree/92d756a00dba2f1915b95ea63b71aeba7d9842a4) | 92d756a0 | ? / – | 미확인 | 3 · 비급여 검색·정렬 |
| [homecare-dolbom-itda-daycare-finder](https://github.com/softm/homecare-dolbom-itda-daycare-finder/tree/caabf3354df0ae06f4e2c144d1835a06bbfa0ffd) | caabf335 | – / – | 미확인 | 4 · 전신 서비스 중복 확인 |
| [homecare-nationwide-care-services-map](https://github.com/softm/homecare-nationwide-care-services-map/tree/8e09cee860688f4977a3df51f9db1665566f95ac) | 8e09cee8 | – / – | 미확인 | 4 · 서버와 독립 인증 분리 |
| [medical-finder](https://github.com/softm/medical-finder/tree/c3bccda62c7cb7a5414d699eaab8df0804d57f8f) | c3bccda6 | ? / – | 미확인 | 4 · MVP 운영 여부 |
| [farmland-policy-map](https://github.com/softm/farmland-policy-map/tree/6518eab6d38b956538e8a39490d502e77c9f068e) | 6518eab6 | – / – | 미확인 | 4 · 정책 GIS 실제 사용 여부 |
| [jeonsehannun](https://github.com/softm/jeonsehannun/tree/b4b78cf754667f3658a63bf1d936ca33d639f3b7) | b4b78cf7 | – / – | 미확인 | 4 · 주택 기록 화면의 지도 필요성 |
| [sijanghannun](https://github.com/softm/sijanghannun/tree/f08da0a4b7c18ed78a1c51fd50e3e660b885ada7) | f08da0a4 | – / ? | 미확인 | 4 · 골목 체험 지도 교체 제외 검토 |

1. 전기차부터 별도 PR에서 SDK, 목록·상세 동기화, 지역 필터를 연결한다. 실시간 상태·요금·TOP 정렬 결과 동일성 확인 후 확대한다.
2. 수소차·맛집은 1단계 어댑터를 활용하고 권한 거부, 사진 접근성, 카드형·목록형·간단형 복귀를 확인한다.
3. 지도 엔진과 업무 로직을 유지한 채 검색·시트·상세를 먼저 선택 적용한다. 주행·도형 편집·레이어 제스처는 분리한다.
4. 운영 여부와 지도 역할이 불명확한 대상은 적용 대상을 확정한 뒤 착수한다. 단계마다 단일 서비스 전용 PR에서 원본 pin·체크섬, 데이터 개수, 지도 인증과 모바일 복귀를 비교하고 실패 시 직전 pin으로 복구한다. 이번 변경은 휴양림에 한정한다.

## 돌봄한눈 PC·모바일 대조

돌봄 main 3cdf6756, 휴양림 7a548ad6과 이번 변경을 [기존 검수표](dolbom-parity-20261224.md) 및 공통 INTERACTION-AUDIT-043의 31개 동작·26개 시나리오에 대조했다. 기존 기록 중 시군구, 주소, 음성, 사진 격자와 PWA 보류는 0.4.14에서 해소됐다. 아래 표는 구현과 자동 점검의 범위이며 실기기 통과를 뜻하지 않는다.

| 동작 | PC / 모바일 적용 | 차이 및 확인할 점 |
|---|---|---|
| F01–06 | 지도·독립 목록 진입, 시군구·주소·음성, 시설 필터·정렬·보기 3종 | 모바일 좁은 화면은 메뉴로 진입. 주소는 50km 직선 거리. 음성 실권한 별도 |
| F07–12 | 드래그·확대·재검색·현재 위치·유형·전국 복귀 | P1 돌봄 care-location-state.js의 권한 차단 상시 표시와 설정 도움말이 없음. forest-shell은 거부 문구 표시 |
| F13–16 | 행·마커·라벨 선택과 스크롤 동기화 | PC 연속 스크롤 및 모바일 첫·끝 행의 실제 관성 경계 추가 확인 |
| F17–18 | 상세 이전·다음·닫기, 사진 확대·격자·객실 전환 | P2 돌봄 care-photo-pagination.mjs의 10장 단위 추가 표시와 masonry 미적용. 객실 사진은 최대 20장, 격자 사용 |
| F19–22 | 지도·목록 전환, 메뉴, 시트, 상세 확장 | PC 좌측 목록·우측 상세, 모바일 드래그. 핀치 중 메뉴 닫힘·사진 스와이프 충돌 실기기 확인 |
| F23–24 | 공유·비교·저장·PDF·방문 순서 | 가족별 공유 취소·기관 상담·관리자·공단평가는 돌봄 전용. 경로 순서 추천은 좌표 기반 |
| F25–27 | 회전·목록 복원·같은 탭 로그인 복귀 | P1 외부 SNS에서 WebView 복귀 시 상세·스크롤·키보드 확인. 결함 확정 전 |
| F28–31 | 실패 안내, 키보드, 설치·업데이트, 당겨서 갱신 | 객실 상세·사진은 온라인 필요. 실제 설치·스크린리더·마이크는 사용자 검수 |

| 검수 | 근거와 잔여 범위 |
|---|---|
| A01–03 | responsive-check 화면 9종, pilot-check 1360·390. 기준 전체 크기와 3회 회전 조합은 미검수 |
| A04–09 | 메뉴, 모의 위치, 지역·필터·마커·재검색. 느린 GPS·길게 누르기·연속 핀치 별도 |
| A10–13 | UI 스크롤·사진 탐색·상세 복귀 및 객실 전환 검사. 양끝 스와이프와 10회 반복 별도 |
| A14–16 | 계정 복귀 모의 검사, 시트·인증 실패·GZIP 검사. 계정 쓰기 및 실제 장애 주입 제외 |
| A17–20 | production-smoke 실지도 인증·타일·마커·예약·객실 조회, pilot-check 비교·저장. 모든 공유 조합 3회 반복 제외 |
| A21–24 | 공통 CI 호환성·대용량·WebView 검사. 물리 기기·보조기기·10회 재마운트 미인증 |
| A25–26 | 동일 데이터 픽셀 비교 미실행. 과거 PR 재실행 없이 현재 PR CI 및 Pages 확인 |
