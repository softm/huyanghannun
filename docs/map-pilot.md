# 휴양림한눈 공통 지도 UI 시범 적용

기본 화면과 시범 화면을 별도 빌드한다. PR 검사에서 생성된 huyanghannun-map-pilot 아티팩트를 풀고 그 디렉터리에서 python3 -m http.server 8091 --bind 127.0.0.1 명령을 실행하면 http://127.0.0.1:8091/ 로 확인할 수 있다. 기존 개발 화면과 다른 포트로 서비스워커와 저장소를 분리한다. 파일을 직접 열면 모듈과 캐시가 작동하지 않는다.

## 재현

```sh
git clone https://github.com/softm/hannun-map-web.git .map-web
git -C .map-web checkout --detach 6a765feffed59fc8ce03b59dd4c9361976a47f7d
# v0.4.2 태그가 가리키는 커밋을 확인
git -C .map-web rev-parse v0.4.2^{commit}
node scripts/build-pilot.mjs
node scripts/verify-snapshot.mjs
npm install --no-save --package-lock=false playwright@1.62.1
npx playwright install chromium
node scripts/pilot-check.mjs
node scripts/naver-check.mjs --mock --pilot
```

pilot/library.json은 정식 v0.4.2 릴리스 커밋의 패키지 및 소스 21개 Git 객체 ID·SHA-256·바이트 수를 고정한다. 빌드는 정식 release/0.4.2.json의 파일 목록과 해시 및 크기를 대조한 후 실제 파일까지 검증하고 .pilot/shared에 배포용 모듈을 포함한다. 라이브러리 저장소의 스크립트 실행과 런타임 CDN 참조는 없다. 기존 preview와 production 빌드는 파일 목록을 유지한다.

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

## 0.4.2 상호작용 시범
공통 아이콘, 목록·지도 토글, 전체 지도, 비모달 상세와 스크롤 동기화 프로필을 활성화한다.
휴양림의 기존 지역·시설·거리 필터, 예약 링크, 비교, 즐겨찾기, 클러스터 및 명시적 영역 재검색 정책은 유지한다.
초기 분할 목록에서 플로팅 목록 버튼으로 전체 지도를 열 수 있다. 네이버 지도 유형 변경은 실제 SDK에서만 지원된다.
CI 및 라이브 타일 검증 결과를 별도로 확인하기 전에는 배포하거나 main에 병합하지 않는다.

### 0.4.2 추가 검수
- 모바일 첫 진입은 전체 지도 focus. 목록/필터를 열면 검색·시설·거리 조건을 사용할 수 있다.
- 공유는 공개 휴양림 ID/지도 보기/허용 필터만 포함. 저장·계정 상태는 공유하지 않는다.
- 즐겨찾기 workspace 전환 시 검색 조건 및 지도/목록 snapshot을 별도로 보존한다. 인증은 현재 휴양림 서비스에 연결하지 않고 공통 host API만 검증한다.
- 실제 네이버 검수는 상세 진입 및 회전 후에도 타일 요청 안정화 및 49개 표본 위치에서 decoded tile coverage를 요구한다.
- 기존 31개/26개 체크의 부분 및 미완 항목은 라이브러리 docs/INTERACTION-AUDIT-042.md에 기록한다.

### 0.4.2 후속 UX
- focus 첫 화면 상단 지도 오버레이, 하단 저작권 안전 여백, 세로 focus 상세의 하단 패널을 공통 CSS로 적용한다.
- 지도 안전 사각형을 서비스 마커 어댑터로 전달하여 상세에 가려지는 선택 핀만 이동한다. 공간이 없는 전체 상세는 이동하지 않는다.
- 독립 목록의 읽기 도구 자동 접기·복원 및 당겨서 새로고침을 활성화한다. 당겨서 새로고침 시 검증된 Worker snapshot을 다시 요청하며 필터·즐겨찾기·비교함은 유지한다.
- CI에서 브라우저 터치 에뮬레이션, 실지도 tile coverage, 마커 hit-test, 회전, 기존 시설 및 예약을 함께 검사한다.

### Android WebView 호환성 보강
- 시범 화면만 viewport-fit=cover와 safe-area 외곽 여백 지원. `--hn-inset-top/right/bottom/left`로 아직 처리하지 않은 native inset(CSS px)을 제공할 수 있다. 기본값은 CSS env, 하단 중복 여백은 제거한다.
- native 호스트 연동 계약: 시범 페이지의 `window.hannunMapHost.handleBack()`이 true이면 WebView.goBack/Activity 종료를 추가로 수행하지 않는다. 비교창·동일 좌표 그룹창·필터부터 닫으며 공통 상세·목록·지도 순서로 위임한다. false일 때만 호스트 history/종료 처리를 진행한다. 외부 사이트로 이동한 경우 JS 평가하지 말고 호스트의 origin allowlist를 적용한다.
- 미리보기 지도는 두 손가락 중점 기준 정수 줌/이동을 적용하고 핀치 중 마커 클릭과 남은 손가락의 자동 패닝을 막는다. 네이버 지도는 SDK 기본 제스처를 그대로 사용한다.
- pilot-check: CDP 두 손가락 입력, 지도 마커 좌표 변화, 중복 상세 진입 차단, 안전 영역 값 주입, 비교창 및 메뉴 back callback, 기존 당겨 새로고침/오프라인/PWA 검증. naver-check --pilot의 live 검사에 두 손가락 입력과 추가 타일/마커 화면 변화 확인을 포함한다.
- 이 저장소에는 Android Activity/실제 계정 OAuth 연동이 없다. 공통 샘플에서 동일 탭 문서 이동 후 복귀를 검증하며 실제 로그인·로그아웃·앱 백그라운드/프로세스 재시작, 물리 Android System WebView, 실제 컷아웃 및 IME, 시스템 back은 미검증이다. 운영 배포는 하지 않는다.

### 0.4.2 최종 릴리스 후보 적용
- 기준 커밋 hannun-map-web `822fcf2d669f9f04c4656d0737df34ca9f10752d`; 휴양림한눈 기존 PR head `2303dbbbda6d10b79783cd4ea7947678f0477e42`. 21개 파일의 Git blob 및 SHA-256을 검증한 뒤 시범 빌드에 복사한다.
- 공통 비모달 상세 높이 계산을 사용하고, 568×320 가로 화면에서 서비스 외곽 헤더·필터·검색 행 높이만 압축한다. 목록/지도 높이 및 일반·확장 상세 이전/다음 도크를 검사한다.
- local pilot account round trip: 같은 탭 테스트 문서에 갔다가 돌아온 후, 필터·선택·목록 모드/형식·스크롤 앵커·지도 중심/줌·상세 복원, 잘못된 토큰과 재사용 거부를 확인한다. 실제 네이버 검사에도 동일 방식으로 재인증 및 타일 49지점 복원을 확인한다.
- 호스트 계약: 신뢰하는 서비스 origin에서 인증 시작 전에 `window.hannunMapHost.saveReturn()` (동기, 문자열 또는 null), 인증 성공을 호스트가 확인한 뒤 동일 탭 서비스 복귀에서 `await window.hannunMapHost.restoreReturn(token)` (비동기, boolean). 데이터/지도 초기화 완료까지 기다린다. 토큰은 sessionStorage에 있는 10분 일회성 상태를 조회하기 위한 값이며 인증 토큰이 아니다. URL, 외부 OAuth, 로그에 노출하지 않는다. 서비스 필터와 지도 상태만 저장하며 위치 권한이나 GPS 좌표를 별도 저장하지 않는다. 문서 교체 후에는 사용자가 위치를 다시 허용해야 하며 거리순/반경은 초기화한다. 지도 중심 자체는 탐색 위치로 저장한다. 계정 정보, 예약, 비교함 권한을 복원하는 API가 아니다.
- 실제 서비스에는 OAuth/계정 화면 및 Android Activity가 아직 없다. 테스트용 계정 문서는 Playwright 경로 대역으로만 제공한다. 실제 OAuth 로그인, 물리 Android 기기 GPS, WebView/IME/시스템 back은 별도 검수 대상이다.
- 원복은 PR의 이전 정상 head 또는 이전 library lock으로 돌리고 동일 검사를 실행한다. main, Worker, 운영 Pages 설정은 변경하지 않는다.

### 0.4.2 정식 릴리스 고정
- [정식 Release v0.4.2](https://github.com/softm/hannun-map-web/releases/tag/v0.4.2), 고정 SHA `6a765feffed59fc8ce03b59dd4c9361976a47f7d`. 기존 검증 SHA `822fcf2d669f9f04c4656d0737df34ca9f10752d`와 런타임 21개 파일은 완전히 동일하다.
- CI는 release 매니페스트의 파일 목록, Git blob, SHA-256, 바이트 수를 lock 및 실제 소스와 삼중 대조한다. 실제 지도/PC·모바일 회귀 검사는 기존 PR 전용 CI 절차를 유지한다.
- 이전 검증 head `7e085209b09418b64823f31002514572aed5c479`의 [실지도 및 스크린샷 증빙](https://github.com/softm/huyanghannun/actions/runs/51393899575)을 비교 기준으로 사용한다. 재검증 결과는 이 PR의 새 CI 실행에서 확인한다.
- 원복은 이전 PR 커밋으로 revert하거나 CI checkout·lock·빌드 검증 및 관련 문서를 함께 복원한다. 정식 태그를 이동하지 않는다. 서비스 main과 운영 환경은 변경하지 않는다.

### 정식 운영 전환
앞선 시범 전용/비배포 기술은 검수 단계의 기록이다. 운영 전환에서는 검증된 공통 UI 빌드와 동일한 자산을 정식 운영에 포함한다. 최신 Worker 데이터·지도 인증·noindex 제거·PWA 및 배포 후 실지도 검수는 docs/production.md 참고.

### 0.4.3 동일 상태 시각 비교 (이전 후보 기록)
- 라이브러리 draft 고정 SHA `5cc5d87e8122fd830d7efc2919ed7b1df996a96a`; 21개 런타임 파일 검증.
- 실제 SDK가 제공하는 HYBRID를 시범판 처음 지도 유형으로 사용하고 공유 링크 및 계정 복원의 명시 설정은 우선한다. 지도 유형 버튼은 SDK 초기화/교체 후 실제 상태를 반영한다.
- 2048×1071 및 390×844 지도/상세 캡처, 49점 decoded tile 표본 검증, 실제 SDK 유형, 패널 및 조작 버튼 크기를 로그로 남긴다.
- 돌봄한눈은 공개 공유 좌표를 사용해 GPS 권한을 요청하지 않는다. 외부 참조 실패는 별도 근거 JSON 및 incomplete PNG로 표시하며, 휴양림 실지도 검사 실패를 우회하지 않는다.
- 시설별 실제 정보만 카드에 표시한다. 임의 사진, 돌봄 업무 규칙 또는 실제 로그인은 추가하지 않는다.
- 이 변경은 기존 Draft PR 전용이며 운영 배포하지 않는다.


### 0.4.3 정식 릴리스 고정 (Draft PR #3)
- [정식 Release v0.4.3](https://github.com/softm/hannun-map-web/releases/tag/v0.4.3), SHA `e30aea7af85a3fbf2596ad221825dde8ada7e9c5`; 검증 후보 `378bc57db232f0f0bfc069ac6f1885c7fc4a3ee9`와 파일 차이 0개.
- 런타임 23개 파일(폰트 및 라이선스 포함), Git blob/SHA-256/크기 및 실제 checkout SHA를 검증한다. PWA 39개 자산, 공개 API 42개 유지.
- 이전 [실지도 및 화면 비교 증빙](https://github.com/softm/huyanghannun/actions/runs/51475996300/artifacts/17723427521)은 비교 기준으로 보존한다. 새 고정 SHA에서 실제 지도, 글꼴, PC/모바일 지도·목록·상세 및 돌봄한눈 참조 캡처를 PR CI로 재실행한다. 실기 Android/OAuth는 별도 검증.
- 운영 main 및 Pages·Worker는 변경하지 않는다. 정식 pin 철회 시 이 PR의 이전 정상 head로 revert하고 다시 검증한다.
- PR 브라우저 CI는 해시 검증한 로컬 Pretendard를 시스템 fallback으로 등록하고 휴·양·림·한·눈 글리프를 fontconfig로 확인한다. 웹폰트 face 검사는 그대로 유지하며 대형 외부 Ubuntu 글꼴 패키지 다운로드는 제거한다.
