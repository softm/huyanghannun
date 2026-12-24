# 지도 공통 적용 계획 · 2026-12-24 KST

[중앙 조사표](https://github.com/softm/hannun-development-standards/blob/9e43683ff6808ab3e1e1cb0a9ec024b583df389d/audits/2026-12-24-common-library-upgrade-plan.md)의 63개 저장소를 다시 조회했다. 62개 main과 시장 Android의 main 미조회 상태를 확인했다. 아래 표는 지도 관련 웹·기존 서비스 19개와 관련 앱을 추린 결과다. 기존 감사와 SHA가 같으면 조사값을 재사용했다. 웹 루트 pilot/library.json, package.json, index.html에서 고정 버전과 직접 참조를 추가 확인했다. 하위 번들 및 비공개 빌드에서의 간접 참조는 미확인이다. 미확인은 기능 부재를 뜻하지 않는다.

## 웹 적용 순서

공통 목표는 [0.4.11 소스](https://github.com/softm/hannun-map-web/commit/288a262521076da77dd30a905285819b41c0af0e)다. 33개 파일 원본 해시와 72개 공개 API 기준이며 tag 발행과 구분한다. 아래 main은 작업 시작 시점이다.

| 저장소 및 main | 단계 | 지도 공통 pin | 기존 구현 | 계정 근거 | 우선 적용 및 보존 범위 |
|---|---|---|---|---|---|
| [dolbomhannun 3cdf6756](https://github.com/softm/dolbomhannun/tree/3cdf6756b9da7ab74be1dd5c7caf5b3cda661bd2) | W0 | 독립 기준 화면 | 돌봄 기준 원본, 독립 네이버 지도 | v1 legacy opt-in 흔적, 독립 인증 유지; 구 도메인 registry 재검토 | 기준 원본 ·  상담·기관 계정·공개자료·공단평가·상태 복원 보호. 역통합 금지. |
| [huyanghannun 529d4a05](https://github.com/softm/huyanghannun/tree/529d4a05035a6832dbd399bcf177c8985aae88c9) | W0 | 0.4.10 → 0.4.11 | 네이버 지도 | Cloudflare v1 등록 및 로그인 연동 | 0.4.11 적용. 실제 도로 CORS 차단, 사진 미확보 시설, Android 실기기 복귀 검수 잔여 |
| [evchargingstation c7ca60a4](https://github.com/softm/evchargingstation/tree/c7ca60a4050f5d981790ae42dc13b8fcda86109b) | W1 | 미확인 | 충전소 지도 (README), 공통 import 미확인 | v1 참조/adapter 확인 · registry 등록 | 네이버 지도 동일 계열·충전기 상태/요금/사업자 및 TOP/경로 확인. 공통 SDK/목록/상세/필터 UI 시범. |
| [hydrogenstation 857466b5](https://github.com/softm/hydrogenstation/tree/857466b5898ceefd1d9873aff88e7aa6287b42e7) | W2 | 미확인 | 수소 충전소 지도 | v1 참조/adapter 확인 · registry 등록 | 충전소 가격/운영 상태 유지. 전기차 적용 결과 재사용. |
| [matjiphannun 71485a68](https://github.com/softm/matjiphannun/tree/71485a68cb6d842b62bf090565021064b26cfbfe) | W2 | 미확인 | 네이버 지도 및 TOP5/라벨 (README) | v1 참조/adapter 확인 · registry 등록 | TOP5/라벨·방문기록 유지 ·  지도 셸 및 마커/필터. |
| [dementia-care-map 2f18e65c](https://github.com/softm/dementia-care-map/tree/2f18e65c6530f4abbec52e11aec4390ea897eb57) | W3 | 미확인 | 독립 지도 | v1 연동 미확인/해당성 검토 | 독립 지도에서 공통 지도·현재위치·목록/상세 확인 ·  기관 분류 유지. |
| [softm.tojihannun 3345e6a8](https://github.com/softm/softm.tojihannun/tree/3345e6a8a0d295f24e9216114c83ad9abc4b6342) | W3 | 미확인 | OpenLayers/VWorld 및 구역계 | 계정 메뉴 연동 흔적; 전체 SDK·자료 동기화 미확인 | 필지·구역계·실거래·VWorld/OpenLayers ·  비SDK UI/상태 먼저. |
| [softm.tojiiyonghannun 0377bac4](https://github.com/softm/softm.tojiiyonghannun/tree/0377bac4c67284f5420812003b807b4d3f0ef82a) | W3 | 미확인 | OpenLayers/VWorld 보조 지도 | v1 연동 미확인/해당성 검토 | 용도지역/지적·VWorld 보조 지도 및 거래조회 ·  SDK 강제 전환 금지. |
| [softm.auctionhannun 48425451](https://github.com/softm/softm.auctionhannun/tree/484254511682b8a992b9590b76dba02b14d9f5f7) | W3 | 미확인 | 네이버/VWorld 경매 지도 | v1 참조/adapter 확인 · registry 등록 | 사건·관심물건·기록·경매 VWorld/네이버 ·  개인 작업공간 및 상세 수집 분리. |
| [juyuhannun 655cbabb](https://github.com/softm/juyuhannun/tree/655cbabbd437f63fe54467bd2cc092847a215211) | W3 | 미확인 | 독립 네이버 지도, 주행 탐색·원본 재사용 이력 | registry v1 등록; 직접 호출 미확인 | 주행 2.5D 방향, 전방 탐색·유턴 및 가격·경로 유지. 정적 지도 모드만 먼저. |
| [weatherhannun 56fe8706](https://github.com/softm/weatherhannun/tree/56fe87064344df8b6ad2538a2126f7fb9959810b) | W3 | 미확인 | Leaflet 기상 지도 | v1 참조/adapter 확인 · registry 등록 | PC 고정 메뉴 변경 이후 시트 중첩 확인. Leaflet 레이어·알림 유지 |
| [gilchatgihannun eb1aecf7](https://github.com/softm/gilchatgihannun/tree/eb1aecf77d643471aa4c70ca76c4b2f32c96110d) | W3 | 미확인 | MapLibre 길찾기 | v1 연동 미확인/해당성 검토 | MapLibre/경로 탐색 유지 ·  독립 UI/상태만. |
| [medicalpricehannun 92d756a0](https://github.com/softm/medicalpricehannun/tree/92d756a00dba2f1915b95ea63b71aeba7d9842a4) | W3 | 미확인 | 지도 탐색 | v1 연동 미확인/해당성 검토 | 비급여·기관 조회 데이터 유지, 지도 패널/검색/시설 상세 검토. |
| [homecare-dolbom-itda-daycare-finder caabf335](https://github.com/softm/homecare-dolbom-itda-daycare-finder/tree/caabf3354df0ae06f4e2c144d1835a06bbfa0ffd) | W4 | 미확인 | 네이버 지도 전신 | v1 연동 미확인/해당성 검토 | 전신·중복 서비스 여부부터 확인 후 결정. |
| [homecare-nationwide-care-services-map 8e09cee8](https://github.com/softm/homecare-nationwide-care-services-map/tree/8e09cee860688f4977a3df51f9db1665566f95ac) | W4 | 미확인 | 돌봄 전신/서버 및 기존 지도 | v1 legacy opt-in 흔적, 독립 인증 유지; 구 도메인 registry 재검토 | 서버/돌봄 전신 분리 ·  독립 로그인·공단 데이터/관리 API 보호. |
| [medical-finder c3bccda6](https://github.com/softm/medical-finder/tree/c3bccda62c7cb7a5414d699eaab8df0804d57f8f) | W4 | 미확인 | Leaflet MVP | v1 연동 미확인/해당성 검토 | Leaflet MVP ·  운영/활용 여부 확인 후 결정. |
| [farmland-policy-map 6518eab6](https://github.com/softm/farmland-policy-map/tree/6518eab6d38b956538e8a39490d502e77c9f068e) | W4 | 미확인 | 독립 정책 지도 | v1 연동 미확인/해당성 검토 | 농지 정책 GIS 데이터 보존 ·  운영/활용 여부와 어댑터 필요 확인. |
| [jeonsehannun b4b78cf7](https://github.com/softm/jeonsehannun/tree/b4b78cf754667f3658a63bf1d936ca33d639f3b7) | W4 | 미확인 | 지도 서비스 참조 흔적, 핵심은 주택 점검 기록 | v1 연동 미확인/해당성 검토 | 비지도 또는 해당성 미확인. 계정 참조/실제 호출·origin 확인 ·  데이터와 서비스 업무 기능 유지. |
| [sijanghannun f08da0a4](https://github.com/softm/sijanghannun/tree/f08da0a4b7c18ed78a1c51fd50e3e660b885ada7) | W4 | 미확인 | 골목 체험용 지도, GIS 공통 적용 대상 아님 | v1 연동 미확인/해당성 검토 | 골목 체험 지도 ·  실제 GIS 교체 N/A. |

## Android

| 앱 | main | AdMob | 업데이트 | 리뷰 | WebView |
|---|---|---|---|---|---|
| hydrogenstation.android | 125d3764 | 1.0.5 | 1.0.0 | 1.0.0 | 독자 호스트/공통 미확인 |
| evchargingstation.android | 4a28639c | 1.0.5 | 1.0.0 | 1.0.0 | 독자 호스트/공통 미확인 |
| juyuhannun.android | 51d2375a | 1.0.5 | 1.0.0 | 1.0.0 | 독자 호스트/공통 미확인 |
| weatherhannun.android | 6cf2c8b7 | 독자 광고 SDK | 1.0.0 | 1.0.0 | 독자 호스트/공통 미확인 |
| matjiphannun.android | 84c74ca4 | 1.0.5 | 1.0.0 | 1.0.0 | 독자 호스트/공통 미확인 |
| gilchatgihannun.android | 6bfb0bb6 | 공통 미확인 | 공통 미확인 | 공통 미확인 | 네이티브 앱·N/A |
| sijanghannun.android | - | N/A | N/A | N/A | N/A |
| huyanghannun.android | 44c3a49d | 1.0.8 / a689eb8 | 1.0.0 / 01e15b9 | 1.0.0 / 4b31eeb | 4b07671 원격 |
| softm.care.dementia | de903c2b | 1.0.5 | 1.0.0 | 1.0.0 | 독자 호스트/공통 미확인 |
| softm.care.homecare | 45dd89eb | ac0b6e0 (commit) | 1.0.0 | 1.0.0 | 독자 호스트/공통 미확인 |
| softm.realestate.tojihannun | 9ac619a8 | 1.0.5 | 1.0.0 | 1.0.0 | 독자 호스트/공통 미확인 |
| softm.realestate.tojiiyonghannun | 0d46299b | 1.0.5 | 1.0.0 | 1.0.0 | 독자 호스트/공통 미확인 |

휴양림 앱은 README와 Gradle 모듈 연결 기준이다. AdMob 1.0.8, 업데이트 1.0.0과 리뷰 1.0.0을 기준으로 삼는다. 리뷰 main 4893c22와 고정 4b31eeb를 구분한다. 광고 비활성화·미발급 정책을 유지하고 신규 지면은 별도 승인 후 적용한다.

## 단계별 진입 기준과 누락 점검

1. W0 휴양림에서 PC 좌측 목록과 우측 비모달 상세, 모바일 시트와 지도 전환, 마커 선택·필터·로그인 복귀 및 순서 저장을 돌봄 기준과 대조한다. 사진 출처와 누락 처리, 경로 실패 시 직선거리, PDF와 Android 공유를 확인한다. 돌봄은 기준으로 유지한다.
2. W1 전기차에서 공통 SDK, 현재 위치, 클러스터, 검색과 목록 3종, 상세 선택 복귀를 먼저 고정한다. 충전기별 상태·요금 갱신과 TOP5 검증 후 비교함·필터·공유를 선택한다. Android 광고 1.0.5 호환성은 별도 PR에서 검증한다.
3. W2 전기차의 지도·목록 동기화와 위치 권한 검수가 끝나면 수소와 맛집을 각각 전환한다. 실시간 상태와 방문 기록을 보존하고 계정 복귀 및 선택적 저장 동기화를 분리 검증한다.
4. W3 주유 정적 모드와 경매·의료 목록부터 적용한다. 경로·주행·지적도·기상 레이어는 독립 유지한다. 다른 지도 엔진은 시트, 스크롤 복귀, 보고서부터 적용한다. 기능별 기존 동작과 공통 API가 겹치는 부분만 교체한다.
5. W4 전신·보조 지도는 운영 여부와 담당 범위를 확정한 후 판단한다. GIS 불필요 서비스에는 지도 의존성을 추가하지 않는다.

각 단계에서 서비스별 별도 PR, 고정 SHA와 manifest 검증, 자동 CI, 사용자 PC·모바일 검수, 운영 파일 대조 순으로 확인한다. 오류 시 직전 pin과 배포 워크플로를 함께 revert한다. 이번 변경 범위는 공통 지도와 휴양림 웹에 한정한다.
