# 지도 웹 공통화 점검 · 2026-12-25

[기존 조사](map-adoption-20261224.md)의 지도 서비스·관련 프로젝트 19개와 추가 후보 4개의 main을 확인했다. 웹에서 사용하는 hannun-map-web 버전만 집계했다. 루트 pilot/library.json과 index.html, package.json에서 확인한 직접 사용 근거가 기준이다. 읽을 수 없는 경로와 중첩된 빌드, 별도 배포에서의 간접 사용은 미확인으로 둔다. 미확인은 기능 부재나 버전 0이라는 뜻이 아니다.

기준 0.4.24를 고정한 웹은 휴양림한눈 1개다. 이번 변경은 0.4.25의 담은 목록·비교·보고서 및 모바일 검색과 0.4.26의 사진 대체·지도 복귀를 포함한다. 최종 고정은 [f2c04e8](https://github.com/softm/hannun-map-web/commit/f2c04e8b6ca36eb6679864bb5f924aeb996d362c)이며 공개 API 89개와 잠금 파일 34개다. 다른 서비스는 수정하지 않았다.

| 저장소 | 점검 main | 기준 버전 | 단계 및 보존 항목 |
|---|---|---|---|
| dolbomhannun | [b8c624c5](https://github.com/softm/dolbomhannun/tree/b8c624c5761002159b5c76d2c72ac294d28dfe76) | 미확인 | 기준 원본 유지 |
| huyanghannun | [8e61cd1f](https://github.com/softm/huyanghannun/tree/8e61cd1f23acea193b174e4fc221e3a674b0ed15) | 0.4.24 → 0.4.26 | 선행 적용 · 예약과 숲나들e 자료 |
| evchargingstation | [c7ca60a4](https://github.com/softm/evchargingstation/tree/c7ca60a4050f5d981790ae42dc13b8fcda86109b) | 미확인 | 1 · 커넥터·요금 및 실시간 상태 |
| hydrogenstation | [857466b5](https://github.com/softm/hydrogenstation/tree/857466b5898ceefd1d9873aff88e7aa6287b42e7) | 미확인 | 2 · 가격과 영업 상태 |
| matjiphannun | [71485a68](https://github.com/softm/matjiphannun/tree/71485a68cb6d842b62bf090565021064b26cfbfe) | 미확인 | 2 · TOP5와 방문 기록 |
| dementia-care-map | [2f18e65c](https://github.com/softm/dementia-care-map/tree/2f18e65c6530f4abbec52e11aec4390ea897eb57) | 미확인 | 3 · 기관 분류와 위치 |
| softm.tojihannun | [3345e6a8](https://github.com/softm/softm.tojihannun/tree/3345e6a8a0d295f24e9216114c83ad9abc4b6342) | 미확인 | 3 · VWorld 구역계 및 거래 |
| softm.tojiiyonghannun | [0377bac4](https://github.com/softm/softm.tojiiyonghannun/tree/0377bac4c67284f5420812003b807b4d3f0ef82a) | 미확인 | 3 · 지적도와 용도지역 |
| softm.auctionhannun | [48425451](https://github.com/softm/softm.auctionhannun/tree/484254511682b8a992b9590b76dba02b14d9f5f7) | 미확인 | 3 · 경매 지도·사건 기록 |
| juyuhannun | [9fcf9b36](https://github.com/softm/juyuhannun/tree/9fcf9b36015adb974203876b98b7559f3658deb6) | 미확인 | 3 · 정적 지도 먼저, 주행 모드 격리 |
| weatherhannun | [da7c7050](https://github.com/softm/weatherhannun/tree/da7c7050d9c8f3301c28a9d94446c07420f7372a) | 미확인 | 3 · Leaflet 기상 레이어·알림 |
| gilchatgihannun | [eb1aecf7](https://github.com/softm/gilchatgihannun/tree/eb1aecf77d643471aa4c70ca76c4b2f32c96110d) | 미확인 | 3 · MapLibre 경로 보존 |
| medicalpricehannun | [92d756a0](https://github.com/softm/medicalpricehannun/tree/92d756a00dba2f1915b95ea63b71aeba7d9842a4) | 미확인 | 3 · 비급여 검색·정렬 |
| homecare-dolbom-itda-daycare-finder | [caabf335](https://github.com/softm/homecare-dolbom-itda-daycare-finder/tree/caabf3354df0ae06f4e2c144d1835a06bbfa0ffd) | 미확인 | 4 · 전신 서비스 중복 확인 |
| homecare-nationwide-care-services-map | [fa7d7531](https://github.com/softm/homecare-nationwide-care-services-map/tree/fa7d753173154cefda54ecfbc886d07924d5e17c) | 미확인 | 4 · 서버와 독립 인증 분리 |
| medical-finder | [c3bccda6](https://github.com/softm/medical-finder/tree/c3bccda62c7cb7a5414d699eaab8df0804d57f8f) | 미확인 | 4 · MVP 운영 여부 |
| farmland-policy-map | [6518eab6](https://github.com/softm/farmland-policy-map/tree/6518eab6d38b956538e8a39490d502e77c9f068e) | 미확인 | 4 · 정책 GIS 실제 사용 여부 |
| jeonsehannun | [b4b78cf7](https://github.com/softm/jeonsehannun/tree/b4b78cf754667f3658a63bf1d936ca33d639f3b7) | 미확인 | 4 · 주택 기록 화면의 지도 필요성 |
| sijanghannun | [f08da0a4](https://github.com/softm/sijanghannun/tree/f08da0a4b7c18ed78a1c51fd50e3e660b885ada7) | 미확인 | 4 · 골목 체험 지도 교체 제외 검토 |
| bunyanghannun | [8e534661](https://github.com/softm/bunyanghannun/tree/8e534661440312e97baabdccd7957829342d303f) | 미확인 | 추가 후보 · 지도 탐색 주기능 여부 확인 후 분류 |
| bizhannun | [33ddca61](https://github.com/softm/bizhannun/tree/33ddca61e4413d1ef95ab4017694be4e8a93eaaa) | 미확인 | 추가 후보 · 지도 탐색 주기능 여부 확인 후 분류 |
| foodhannun | [1980111e](https://github.com/softm/foodhannun/tree/1980111e4aadad635451d1303de3edcb20450b07) | 미확인 | 추가 후보 · 지도 탐색 주기능 여부 확인 후 분류 |
| hannunae-web | [22e2d57c](https://github.com/softm/hannunae-web/tree/22e2d57c9a2928257ceb098dec73288ba07b7b02) | 미확인 | 추가 후보 · 지도 탐색 주기능 여부 확인 후 분류 |

## 적용 절차

1. 전기차 충전소에서 기존 지도 SDK와 클러스터를 대조한다. 검색과 상세 복귀부터 기능 단위로 연결하고 충전 상태·시각·요금은 서비스가 계산한다.
2. 수소충전소와 맛집에서 정보 갱신 및 즐겨찾기 저장 키를 보존한다. 담기 → 저장 목록 → 비교표 → PDF에서 ID와 순서가 일치해야 한다.
3. 지도 제공자와 업무 모델이 다른 서비스는 필터·목록·패널부터 분리한다. 주행, 경매 이력, 필지, 날씨 레이어는 개별 검증하고 변경 전후 좌표와 선택 상태를 대조한다.
4. 옛 서비스·서버·부가 지도 후보는 실제 운영 경로와 중복 여부를 확인한 뒤 적용 대상을 확정한다. 돌봄한눈은 기준 화면으로 유지한다.

각 단계에서 서비스 한 곳씩 고정 SHA와 해시를 기록하고 기존 로컬 자료, 모바일 제스처, 위치 복귀, 키보드, 운영 타일을 검증한다. 오류 시 서비스 어댑터와 잠금 파일을 같이 이전 커밋으로 되돌린다.

## 휴양림한눈 변경

돌봄한눈 b8c624c5의 care-saved-entry, care-comparison-workspace, care-mobile-search-sheet, care-mobile-focus를 참고했다. 휴양림 +와 비교함은 huyang-compare-v1의 기존 순서를 따르며 별표는 huyang-favorites-v1을 유지한다. 즐겨찾기와 비교함의 공유·경로·정렬을 구분하고 비교 보고서는 비교함 기준으로 생성한다. 0.4.8 문서의 담은 목록 기본 진입 설명은 이 변경으로 대체된다. 롤백 기준은 서비스 8e61cd1 및 공통 c715376이다.
