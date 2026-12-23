# 휴양림한눈 공통 지도 UI 시범 적용

기본 화면과 시범 화면을 별도 빌드한다. PR 검사에서 생성된 huyanghannun-map-pilot 아티팩트를 풀고 그 디렉터리에서 python3 -m http.server 8091 --bind 127.0.0.1 명령을 실행하면 http://127.0.0.1:8091/ 로 확인할 수 있다. 기존 개발 화면과 다른 포트로 서비스워커와 저장소를 분리한다. 파일을 직접 열면 모듈과 캐시가 작동하지 않는다.

## 재현

```sh
git clone https://github.com/softm/hannun-map-web.git .map-web
git -C .map-web checkout --detach 6130ed213afc50cb4520e795d660a4367c1f0815
node scripts/build-pilot.mjs
node scripts/verify-snapshot.mjs
npm install --no-save --package-lock=false playwright@1.62.1
npx playwright install chromium
node scripts/pilot-check.mjs
node scripts/naver-check.mjs --mock --pilot
```

pilot/library.json은 0.4.1 커밋의 패키지와 소스 Git 객체 ID를 고정한다. 빌드는 파일별 일치 여부를 검사하고 .pilot/shared에 배포용 모듈을 포함한다. 라이브러리 저장소의 스크립트 실행과 런타임 CDN 참조는 없다. 기존 preview와 production 빌드는 파일 목록을 유지한다.

## 역할과 검증

- 공통 mountMapUI가 목록 보기 3종, 메뉴, 드래그, 선택, 상세 전환과 스크롤 복원을 담당한다. 검색어와 필터는 기존 forest-shell의 입력과 동일한 흐름으로 처리한다.
- 휴양림의 검증 데이터, 시설 교집합, 즐겨찾기, 비교함, 예약 링크와 명시적 지도 영역 검색을 유지한다. forestId 문자열을 공통 ID로 사용한다.
- 네이버와 미리보기 지도는 기존 clusterRows로 그룹을 계산한다. 시범 네이버 지도는 공통 createNaverAdapter의 patch, ready, resize, setLocation을 이용한다. 공통 목록에는 좌표를 중복 전달하지 않는다. 동일 좌표를 확대하면 기존 선택 창이 열린다. 휴양림의 클러스터 그룹 규칙은 유지하고 공통 SDK 마커 생명주기만 사용한다.
- 217건 고정 스냅샷을 사용한다. 자동 검사는 공공 타일을 차단하고 네이버 SDK 대역, 가상 위치, 오프라인 재시작을 사용한다. 실제 네이버 인증은 아래 PR 전용 검사에서 확인하고 단말 WebView는 별도 확인한다.
- 기본 화면 복귀는 원래 빌드를 사용한다. 운영 배포, Worker 변경, 수집 실행은 없다.

## 작은 화면과 가로 화면 회귀 검사

`node scripts/responsive-check.mjs`를 실행한다. 320×568, 360×640, 667×375, 844×390, 768×1024, 1024×600, 1360×550 화면에서 지도 및 목록 높이, 페이지 넘침, 검색, 목록 보기 3종, 회전, 상세·예약·비교·즐겨찾기, 시설 필터 및 패널 전환을 검사한다. 가로 화면에서는 지도와 목록을 좌우로 배치하며 상세·비교표의 내부 스크롤을 보장한다. 필터가 펼쳐진 경우에는 페이지를 스크롤할 수 있다. 스크린샷은 Actions의 huyanghannun-browser-screenshots 아티팩트에 저장한다. 기준 캡처는 커밋 3d7254c에서 실행했다. 공통 라이브러리 및 운영 화면을 직접 수정하지 않는다.

## 네이버 실지도 검사

같은 저장소의 `feature/hannun-map-web-040-pilot` PR에서는 기존 저장소 변수 `HUYANG_NAVER_CLIENT_ID`를 주입하여 `node scripts/naver-check.mjs --pilot`을 실행한다. 별도 SDK 연결 검사, 실제 타일 HTTP 응답 및 지도 내 49개 지점의 디코딩된 타일 범위, 클러스터 클릭 확대, PC 창 크기 변경(1360×900 → 1024×600), 모바일 회전(390×844 ↔ 844×390), 위치 검색(브라우저 에뮬레이션의 고정 좌표, 18건), 유명산 마커 클릭 및 상세 열기를 확인한다. 브라우저 테스트용 서버만 사용하며 인증 키는 로그에서 마스킹한다. 실물 기기의 GPS 및 운영 배포는 검사 대상이 아니다.

## 0.4.1 재적용

- 공통 SDK 내부 surface가 setSize의 인라인 픽셀 크기를 격리한다. 시범 CSS의 강제 크기 우선순위, 시트와 캔버스의 중복 영역 규칙, 가로 배치 및 현재 위치 halo 재정의를 제거했다.
- 휴양림별 카테고리 색상, 검색 필터, 비교표, 서비스 헤더 및 공간 확보 규칙은 그대로 유지한다.
- 첫 타일 완료와 지도 영역 갱신은 공통 ready/tiles 이벤트를 사용한다. 마커의 기존 클러스터 확대/동일 좌표 선택 정책을 유지하고 공통 patch로 차분 갱신한다. 모의 SDK에서도 인라인 크기와 회전 후 surface 크기를 검사한다.
- CI는 Noto CJK 글꼴을 설치하고 한국어 폰트 매칭을 확인한다. 시범 화면은 OS별 한국어 폴백을 명시한다. 실제 타일 검사는 0.4.1 적용 전 PR 0f13841의 스크린샷과 동일한 화면 및 좌표를 사용한다.
- 기존 독립 기본 빌드의 네이버 지도 어댑터는 원본 회귀 비교용으로 유지한다. 시범용 모듈은 .pilot에만 포함되며 운영 배포 경로에는 포함되지 않는다.
