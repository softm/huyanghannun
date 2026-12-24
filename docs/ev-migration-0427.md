# 충전한눈 지도 공통 적용 사전 분석 · 2026-12-25

대상은 [충전한눈 웹 c7ca60a](https://github.com/softm/evchargingstation/tree/c7ca60a4050f5d981790ae42dc13b8fcda86109b)이다. 현행 main에는 hannun-map-web 고정 버전이 없다. public/vendor/homecare 아래의 care-popup-geometry.js와 map-marker-placement.js는 돌봄한눈에서 가져온 파일이다. 공통 도입 완료로 집계하지 않는다.

요청한 [0.4.26 f2c04e8](https://github.com/softm/hannun-map-web/tree/f2c04e8b6ca36eb6679864bb5f924aeb996d362c)의 34개 파일과 89개 API가 적용 검토 기준이다. 0.4.27의 추천 방문 경로는 충전소 자동 추천이 아니므로 이번 계획의 도입 항목에서 제외한다. 소스 변경·배포·데이터 수집은 실행하지 않았다.

## 기능별 변경 경계

| 현행 파일 | 공통 적용 후보 | 유지할 동작 및 확인 기준 |
|---|---|---|
| public/js/map.js, vendor/homecare | sdk, placement, markers, controller | 네이버 인증 실패 시 Leaflet·OSM 유지. 그리기 80ms와 영역 갱신 350ms를 기준으로 중복 조회와 좌표 튐을 계측한다. 기본 지도와 대체 지도가 동시에 살아 있지 않아야 한다. |
| data.js, national-search.js | data, requests | 지역별 캐시, 검색 색인 파일명, 원본 gzip과 CDN 자동 해제, demo 혼입 차단, 뷰포트 최대 4지역 기본값 유지. 전국 자료를 한꺼번에 내려받지 않는다. |
| app.js, selection.js, mobile-map-focus.js | mountMapUI, mountResultLayout, sheet, scroll, session | 충전소 ID를 문자열로 유지한다. 목록 스크롤, 마커, 상세, 현재 위치, 지역 확대와 공유 URL 복원에 선택 이벤트가 중복되지 않아야 한다. |
| discovery.js, domain.js, fees.js, station-details.js | 검색·조건 칩·상세 UI만 연결 | 충전기별 커넥터, 출력, 충전대기, 주차비, 이용제한, 회원·비회원 단가, 사업자·시설 필터와 순위는 충전한눈이 계산한다. |
| live-status.js, server, services | 기존 상태 서비스 유지 | 충전소 명세와 실시간 상태를 구분한다. 늦은 응답, 비어 있는 상태, 누락 충전기, 갱신 실패 시 가용으로 표시하지 않는다. 조회 시각·상태 변경 시각 구분을 유지한다. |
| app.js, sw.js, ad-*.js | 저장 목록 표시 및 복귀 UI만 사용 | evchargingstation:favorites:v1과 demo-favorites 키 분리, 계정 보관소, 웹 광고 및 앱 광고 차단, 오프라인 갱신을 보존한다. 비교함으로 즐겨찾기를 강제 이관하지 않는다. |

## 단계와 중단 조건

1. 별도 브랜치에서 현재 공유 URL·저장 ID·지도 이동별 요청 수와 모바일 화면을 기준으로 잡는다. 공통 소스는 커밋과 파일 해시를 고정한다. 기존 운영 화면을 기본으로 두고 별도 미리보기에서만 활성화한다.
2. 데이터와 상태 계산은 유지한 채 검색·필터와 목록을 교체한다. 같은 지도 범위와 필터로 결과 ID, 정렬, 가용 충전기 수, 표시 단가가 일치해야 한다.
3. 지도 제공자별 어댑터를 연결한다. 빠른 이동, 같은 좌표, 지역 경계, 위치 거부, 회전, 복귀를 검증한다. 공통과 기존 코드가 동일 이벤트를 동시에 처리하면 전환을 보류한다.
4. 저장 목록·상세·공유를 연결한 뒤 앱 WebView, 광고, 캐시, 기존 링크를 회귀 검증한다. 전환이 끝난 경로의 중복 코드만 제거한다.
5. 승인된 배포 단계에서 빌드, 운영 지도 인증, data-status.html 및 최신 수집 시각을 독립 확인한다. collect-and-deploy.yml은 main 푸시와 예약 수집에 연결돼 있다. 운영 장애 시 이전 소스·잠금·캐시 버전을 함께 복구하되 최신 충전 상태와 저장 자료는 덮어쓰지 않는다.

## 확인한 범위

기준 커밋에서 live-status, selection, region-selection, fees, discovery, map-utils, station-details, domain, compression, mobile-map-focus, national-search 11개 Node 테스트 파일의 75개 검사가 통과했다. 공통 연결 후 성능이나 실제 충전기 상태를 확인한 결과는 아니다. 저장소의 public/data/manifest.json은 unconfigured 초기값이다. 실시간 운영 수치는 별도 확인해야 한다.
