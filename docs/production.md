# 휴양림한눈 운영 배포
운영 URL: https://softm.github.io/huyanghannun/
GitHub Pages Source는 GitHub Actions를 사용한다. main push/수동 실행 시 운영 빌드를 생성하고 배포한다. HUYANG_NAVER_CLIENT_ID는 휴양림한눈 전용 공개 Client ID만 repository variable에 설정한다. Secret은 사용하지 않는다.
운영 빌드는 Worker main의 최신 manifest와 versioned GZIP을 로딩하며 SHA-256, 크기, 좌표/ID/건수를 확인한다. 네트워크 장애 시 마지막으로 검증한 데이터만 오프라인 복구한다. 테스트 및 Preview는 기존 고정 스냅샷을 유지한다.
Worker 정기 수집: 매주 월요일 09:00 KST, 검증된 변경만 main에 커밋. Worker D1/R2 및 기존 돌봄한눈 운영 자원은 이 배포에서 사용하지 않는다.

## 공통 UI 정식 운영 전환 (현재 운영 v0.4.2 기록)
- `build-production.mjs`는 v0.4.2 고정 릴리스의 검증된 시범 자산을 재빌드하여 운영에 포함한다. noindex/nofollow는 운영 HTML에서 제거하며, 기존 운영의 최신 Worker main 데이터 및 서비스 전용 지도 Client ID 주입 정책을 유지한다.
- 배포 전 `check-production.mjs`가 공통 UI 활성화, 20개 브라우저 소스 해시 및 크기, 시범 어댑터 3개, PWA 캐시 목록·리비전, 최신 데이터 설정을 검증한다. 기존 운영과 동일하게 데이터 검증에 실패하면 배포하지 않는다.
- 원복 기준: 전환 전 main `6537fbc68f27357524598bed8df5a52978dae5d6`. PR #2 병합 커밋을 main에서 revert하고 정상 CI/Pages 배포를 확인한다. 강제 푸시 및 라이브러리 태그 이동을 사용하지 않는다. 사용자 서비스워커는 이전 shell 리비전을 다시 설치한 뒤 탭을 닫고 재접속한다.
- CI PR에서는 테스트용 지도 ID로 운영 빌드를 검증하지만 실제 배포는 하지 않는다. 운영 배포에서는 기존 저장소 변수를 사용한다.
- Pages 배포 후 `verify-live` job은 운영 도메인의 공통 브라우저 자산 20개를 직접 다운로드해 릴리스와 대조하고, 실제 네이버 지도 인증·타일·클러스터·PC/모바일 리스트 및 상세·가로 화면을 검증한다. 위치는 브라우저 고정 좌표로만 검증하며 예약 링크는 열거나 예약하지 않는다.

## 0.4.3 Draft PR #3 검토
- 정식 [v0.4.3 Release](https://github.com/softm/hannun-map-web/releases/tag/v0.4.3), 고정 SHA e30aea7af85a3fbf2596ad221825dde8ada7e9c5. 이전 Draft SHA 378bc57db232f0f0bfc069ac6f1885c7fc4a3ee9과 파일 차이 0개. CI 및 운영 빌드 checkout은 lock commit을 직접 대조하며, 운영 설정은 main 병합 승인 전 활성화하지 않는다.
- 공통 23개 runtime 파일, PWA 39개 자산: Pretendard Variable 1.3.9 woff2 및 OFL 라이선스 추가, CDN 없는 로컬 사용. 약 2.06 MB 캐시 증가.
- PC 검색·필터 여백 축소, 좌측 27vw(340–560px), 서비스 사실 기반 metrics 및 메뉴/길찾기/전화 아이콘. 모바일 지도 중심 partial detail와 목록 reading detail 유지.
- CI는 한국어 폰트 face 로딩, 실 SDK 인증/타일, 지도·목록·상세, 반응형 및 독립 돌봄 참조 화면을 캡처한다. 참조 단계는 외부 사이트 상태에 따라 별도로 결과를 판단한다. Android 실기기 및 실 OAuth는 별도 검수.
- 운영 변경 금지 상태: Draft head를 병합하거나 Pages workflow 실행하지 않는다. 추후 승인된 배포에서 회귀 발견 시 이전 운영 커밋 7eacd2e 및 그 library pin/서비스워커 shell revision으로 revert하고 비교/예약/실지도를 재검증한다.
