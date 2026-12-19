# 휴양림한눈 전용 네이버 지도 인증 및 검증
기준: 웹 feature/initial-foundation, Worker ec0718a (217건). 운영 배포 또는 다른 서비스의 인증정보 변경 없이 개발 환경에서 검증한다.

## 1. 전용 Application 만들기
1. https://console.ncloud.com/ 에 로그인한다. VPC 콘솔의 Services → Application Services → Maps → Application 으로 이동한다.
2. Application 등록, 이름은 `휴양림한눈` (또는 `huyanghannun`)으로 설정하고 **Dynamic Map**만 선택한다. Geocoding·Directions·Static Map은 현재 구현에 필요하지 않다. 사용량·과금 및 알림 설정은 콘솔에서 확인한다.
3. Web 서비스 URL에 아래의 개발 호스트를 등록한다. 공식 지침상 포트, 경로, www는 제외하고 http로 시작하는 대표 도메인을 등록하며 http/https는 구분하지 않는다.

| 용도 | 콘솔 등록 값 | 비고 |
|---|---|---|
| 자동/수동 실연동 테스트 | http://127.0.0.1 | 필수 (검증 스크립트가 사용하는 호스트) |
| 로컬 브라우저 수동 테스트 | http://localhost | localhost로 접속할 때만 추가 |
| GitHub Pages (향후 해당 주소를 사용한다면) | http://softm.github.io | /huyanghannun 경로 제외. 지금은 배포하지 않음 |
| 전용 운영 도메인 | 확정된 대표 호스트 | 실제 도메인 확정 후만 추가 |

4. 등록 후 인증정보의 **Client ID**만 확인한다. Client Secret, 액세스 키, 시크릿 키를 브라우저·채팅·GitHub 파일에 넣지 않는다. 기존 돌봄한눈 Application 또는 허용 도메인 설정을 변경하지 않는다.
5. 브라우저 SDK 요청은 최신 `ncpKeyId`를 사용한다. SDK 준비 콜백 이후에도 최초 `tilesloaded`가 완료되기 전에는 지도 연결 완료로 표시하지 않는다. 인증 실패 콜백/SDK 오류/타일 시간 초과 시 기존 OSM 미리보기로 복구한다.

공식 문서:
- https://guide.ncloud-docs.com/docs/application-maps-app-vpc/
- https://guide.ncloud-docs.com/docs/application-maps-troubleshoot
- https://navermaps.github.io/maps.js.ncp/docs/tutorial-2-Getting-Started.html

## 2. 실제 인증 테스트 (개발 PC)
전용 Client ID 발급 후 아래 명령을 웹 저장소 루트에서 실행한다. Node 22 이상 필요. 실제 네이버 요청에 사용량이 발생할 수 있다. 스크립트는 임의 포트의 127.0.0.1 서버를 실행하고, 테스트 응답에만 입력된 공개 Client ID를 적용한다. 저장소 및 운영 환경에는 반영하지 않는다. 이전 PWA 설정을 사용하지 않도록 새 브라우저 컨텍스트를 사용한다.

```bash
git switch feature/initial-foundation
git pull --ff-only
npm install --no-save --package-lock=false playwright@1.62.1
npx playwright install chromium
node scripts/verify-snapshot.mjs
# Bash에서 입력한 값은 명령 기록에 남기지 않는다. macOS 기본 zsh도 export/read 사용 가능.
read -r HUYANG_NAVER_CLIENT_ID
export HUYANG_NAVER_CLIENT_ID
node scripts/naver-check.mjs
unset HUYANG_NAVER_CLIENT_ID
```

설치된 Chrome을 사용하려면 `CHROME_PATH` 환경변수를 지정한다. 검증 스크립트는 실제 SDK 콜백·첫 지도 타일·성공한 이미지 응답을 검사하며, 지정된 테스트 좌표로 주변 18건, 거리순, 사용자 위치 마커, 클러스터, 상세 팝업을 PC/모바일에서 검사한다. 실제 타일 화면은 `.screenshots/naver-live-desktop.png` 및 `.screenshots/naver-live-mobile.png`에서 직접 확인한다. 실제 키를 사용한 검증이 성공하기 전에는 운영 설정이나 배포를 하지 않는다.

## 3. 인증 없는 회귀 검사
```bash
node --test
node scripts/build-shell.mjs --check
node scripts/naver-check.mjs --mock
```
--mock은 SDK 응답, 조기 및 늦은 인증 실패를 모의하여 검증한다. 실제 인증 성공이나 실제 타일 정상 표시의 증거가 아니다. 운영 설정을 반영하지 않으며 공용 지도 서버 요청을 차단한다.

## 4. 실패 시
- 인증 실패: 신규 전용 Client ID와 Web 서비스 URL 등록값(127.0.0.1), Dynamic Map 선택 여부 확인. Client Secret은 입력하지 않는다.
- 타일 시간 초과: 네트워크, 브라우저 콘솔, NCP Maps 사용량 제한 확인. OSM 미리보기와 목록 검색 유지.
- 실연동 성공 후 별도 승인 시에만 확정된 서비스 도메인에 대한 전용 Client ID 설정, 운영 배포 및 실서비스 검증을 진행한다.

## 5. GitHub Actions 실인증 검사
웹 저장소 Settings → Secrets and variables → Actions → Variables에서 `HUYANG_NAVER_CLIENT_ID`에 휴양림한눈 전용 공개 Client ID를 등록한다. Client Secret은 등록하지 않는다. 개발 브랜치 push CI에서만 해당 변수를 환경변수로 연결하여 실제 PC·모바일 검사(127.0.0.1)를 수행한다. PR CI에서는 모의 SDK를 사용하여 중복 실제 요청을 피한다. 변수 미등록 시 push CI의 실인증 검사는 명시적으로 실패한다. 실제 지도 요청은 이용량에 포함될 수 있다. 이 검사는 정적 소스나 운영 환경에 인증값을 반영하지 않는다. 공개 Client ID는 GitHub Variables 및 브라우저에서 열람 가능하므로 Secret처럼 취급하지 않는다.
