# 지도 공통 v0.4.30 적용 현황 · 2026-12-25

기존 점검 대상 23개와 연결된 softm 저장소 목록에서 추가한 관련 후보 8개의 main을 고정해 대조했다. 이 중에는 지도 앱의 전신, 서버, 부가 기능 후보가 포함된다. 31개 모두가 독립 운영 지도 서비스라는 뜻은 아니다. 휴양림한눈은 197f010의 0.4.30을 잠금 파일과 배포 워크플로에서 확인했다. 분양한눈은 public/js/vendor/hannun-map-web/package.json의 버전과 CSS 참조를 확인했다. 나머지 29개는 조사 경로에서 직접 적용 버전을 확인하지 못했다. 중첩 번들, 동적 로딩, 별도 배포와 파일이 없는 경로는 미적용으로 단정하지 않는다.

| 저장소 | main | 조사 시점 | 확인한 파일 |
|---|---|---|---|
| [huyanghannun](https://github.com/softm/huyanghannun/tree/42a8f743eac257d39a92586eff7d8b7621a058eb) | 42a8f743 | 0.4.30 고정 · 이번 PR에서 0.4.31로 변경 | pilot/library.json, index.html, .github/workflows/deploy-pages.yml, README.md |
| [evchargingstation](https://github.com/softm/evchargingstation/tree/c7ca60a4050f5d981790ae42dc13b8fcda86109b) | c7ca60a4 | main 미확인 · Draft #6만 0.4.29 | package.json, public/index.html, README.md, scripts/build.mjs |
| [dolbomhannun](https://github.com/softm/dolbomhannun/tree/7433e5cab198bf74e84ea38a4e2b12386894b771) | 7433e5ca | 기준 원본 · 고정 버전 미확인 | package.json, index.html, README.md |
| [hydrogenstation](https://github.com/softm/hydrogenstation/tree/857466b5898ceefd1d9873aff88e7aa6287b42e7) | 857466b5 | 직접 적용 근거 미확인 | package.json, public/index.html, README.md, scripts/build.mjs |
| [dementia-care-map](https://github.com/softm/dementia-care-map/tree/2f18e65c6530f4abbec52e11aec4390ea897eb57) | 2f18e65c | 직접 적용 근거 미확인 | package.json, public/index.html, README.md, .github/workflows/pages.yml |
| [matjiphannun](https://github.com/softm/matjiphannun/tree/71485a68cb6d842b62bf090565021064b26cfbfe) | 71485a68 | 직접 적용 근거 미확인 | package.json, index.html, README.md, .github/workflows/pages.yml |
| [softm.tojiiyonghannun](https://github.com/softm/softm.tojiiyonghannun/tree/0377bac4c67284f5420812003b807b4d3f0ef82a) | 0377bac4 | 직접 적용 근거 미확인 | package.json, index.html, .github/workflows/deploy-pages.yml, README.md |
| [softm.auctionhannun](https://github.com/softm/softm.auctionhannun/tree/484254511682b8a992b9590b76dba02b14d9f5f7) | 48425451 | 직접 적용 근거 미확인 | package.json, index.html, .github/workflows/deploy-pages.yml, README.md, scripts/build.mjs |
| [softm.tojihannun](https://github.com/softm/softm.tojihannun/tree/3345e6a8a0d295f24e9216114c83ad9abc4b6342) | 3345e6a8 | 직접 적용 근거 미확인 | package.json, index.html, .github/workflows/deploy-pages.yml, README.md |
| [weatherhannun](https://github.com/softm/weatherhannun/tree/da7c7050d9c8f3301c28a9d94446c07420f7372a) | da7c7050 | 직접 적용 근거 미확인 | package.json, index.html, README.md, .github/workflows/pages.yml |
| [juyuhannun](https://github.com/softm/juyuhannun/tree/9fcf9b36015adb974203876b98b7559f3658deb6) | 9fcf9b36 | 직접 적용 근거 미확인 | package.json, public/index.html, README.md, scripts/build.mjs, .github/workflows/pages.yml |
| [gilchatgihannun](https://github.com/softm/gilchatgihannun/tree/eb1aecf77d643471aa4c70ca76c4b2f32c96110d) | eb1aecf7 | 직접 적용 근거 미확인 | package.json, index.html, README.md, .github/workflows/pages.yml |
| [homecare-dolbom-itda-daycare-finder](https://github.com/softm/homecare-dolbom-itda-daycare-finder/tree/caabf3354df0ae06f4e2c144d1835a06bbfa0ffd) | caabf335 | 직접 적용 근거 미확인 | package.json, index.html, README.md |
| [medicalpricehannun](https://github.com/softm/medicalpricehannun/tree/92d756a00dba2f1915b95ea63b71aeba7d9842a4) | 92d756a0 | 직접 적용 근거 미확인 | index.html, README.md, .github/workflows/pages.yml |
| [homecare-nationwide-care-services-map](https://github.com/softm/homecare-nationwide-care-services-map/tree/1044890e4b98b22bc40969b023763eafd911b4da) | 1044890e | 직접 적용 근거 미확인 | package.json, index.html, README.md |
| [jeonsehannun](https://github.com/softm/jeonsehannun/tree/b4b78cf754667f3658a63bf1d936ca33d639f3b7) | b4b78cf7 | 직접 적용 근거 미확인 | package.json, index.html, README.md, .github/workflows/pages.yml |
| [medical-finder](https://github.com/softm/medical-finder/tree/c3bccda62c7cb7a5414d699eaab8df0804d57f8f) | c3bccda6 | 직접 적용 근거 미확인 | index.html, README.md |
| [farmland-policy-map](https://github.com/softm/farmland-policy-map/tree/6518eab6d38b956538e8a39490d502e77c9f068e) | 6518eab6 | 직접 적용 근거 미확인 | package.json, index.html, README.md, scripts/build.mjs, .github/workflows/pages.yml |
| [sijanghannun](https://github.com/softm/sijanghannun/tree/f08da0a4b7c18ed78a1c51fd50e3e660b885ada7) | f08da0a4 | 직접 적용 근거 미확인 | package.json, README.md, .github/workflows/pages.yml |
| [bunyanghannun](https://github.com/softm/bunyanghannun/tree/8e534661440312e97baabdccd7957829342d303f) | 8e534661 | 0.4.8 내장 · public/index.html의 공통 CSS 참조 | package.json, public/index.html, public/js/vendor/hannun-map-web/package.json, README.md, scripts/build.mjs, .github/workflows/pages.yml |
| [bizhannun](https://github.com/softm/bizhannun/tree/33ddca61e4413d1ef95ab4017694be4e8a93eaaa) | 33ddca61 | 직접 적용 근거 미확인 | package.json, index.html, README.md, scripts/build.mjs, .github/workflows/pages.yml |
| [foodhannun](https://github.com/softm/foodhannun/tree/1980111e4aadad635451d1303de3edcb20450b07) | 1980111e | 직접 적용 근거 미확인 | index.html, README.md |
| [hannunae-web](https://github.com/softm/hannunae-web/tree/22e2d57c9a2928257ceb098dec73288ba07b7b02) | 22e2d57c | 직접 적용 근거 미확인 | index.html, README.md, .github/workflows/pages.yml |
| [softm.policyfundfinder](https://github.com/softm/softm.policyfundfinder/tree/de192556bdf9781ce2a416e046c6363004f7b566) | de192556 | 직접 적용 근거 미확인 | package.json, index.html, public/index.html, README.md, .github/workflows/pages.yml |
| [softm.seolgyehannun](https://github.com/softm/softm.seolgyehannun/tree/d3b7b285f08a56ae77d28904e6071d2fdb9ee3a3) | d3b7b285 | 직접 적용 근거 미확인 | package.json, index.html, README.md, .github/workflows/deploy-pages.yml |
| [softm.realestate.tojihannun](https://github.com/softm/softm.realestate.tojihannun/tree/9ac619a893f7802e4e7f470766534ffc83b38d16) | 9ac619a8 | 조사 경로에 파일 없음 | — |
| [softm.realestate.tojiiyonghannun](https://github.com/softm/softm.realestate.tojiiyonghannun/tree/0d46299b006326d9ee47f4b4f95313978a9f2423) | 0d46299b | 조사 경로에 파일 없음 | — |
| [jeonhwahannun](https://github.com/softm/jeonhwahannun/tree/a8a576c135c586eba93c410420281f151db42599) | a8a576c1 | 직접 적용 근거 미확인 | index.html, README.md |
| [jusohannun](https://github.com/softm/jusohannun/tree/34e1a13d09274e8802849864ad47c24673392c6b) | 34e1a13d | 직접 적용 근거 미확인 | index.html, README.md, .github/workflows/pages.yml |
| [sangsokhannun](https://github.com/softm/sangsokhannun/tree/758d58d2cca952f57a8d91f0efe1df652305a893) | 758d58d2 | 직접 적용 근거 미확인 | package.json, index.html, README.md, scripts/build.mjs, .github/workflows/pages.yml |
| [cheongyakhannun](https://github.com/softm/cheongyakhannun/tree/b425cdbf6d5bf2e5e489c8fdc0f23f267ca168fe) | b425cdbf | 직접 적용 근거 미확인 | package.json, public/index.html, README.md, scripts/build.mjs, .github/workflows/pages.yml |

## 단계별 적용

1. 휴양림한눈에서 담은 순서와 비교 PDF를 확인한다. 돌봄한눈 7433e5c의 care-comparison-workspace.css, map-experience.js와 care-route-report.js가 기준이다. 문제 발생 시 서비스 42a8f74의 공통 잠금 및 배포 SHA를 함께 복원한다.
2. 충전한눈은 별도 미리보기에서 인증된 지도 타일과 충전소별 상태 응답을 확인한 뒤 승격한다. 분양한눈은 내장 0.4.8 소스와 원본 차이, 청약일정·분양가·비교 기능부터 대조한다.
3. 수소·맛집·치매기관은 가격, 영업, 방문 기록, 기관 분류를 서비스에 남기고 검색·필터·목록을 먼저 검증한다. 이후 주유·토지·토지이용·경매·길찾기·날씨·비급여는 주행 및 GIS 레이어, 사건 기록과 지도 제공자를 보존하며 단계적으로 적용한다.
4. 기타 후보는 운영 경로와 중복 여부부터 확인한다. 돌봄한눈은 기준 원본으로 유지한다. 각 서비스는 기존 저장 데이터와 ID, 지도 이동, 모바일 제스처를 확인하고 별도 고정 및 PR로 이행한다.
