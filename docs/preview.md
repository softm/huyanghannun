# 휴양림한눈 개발용 Preview

- 운영 Pages 또는 Worker/D1/R2를 변경하지 않는다. main 병합 금지.
- feature 브랜치에서 `node scripts/build-preview.mjs`로 정적 파일만 `.preview/`에 생성한다.
- 빌드는 noindex/nofollow, robots.txt, 개발용 배너와 별도 PWA 캐시 리비전을 포함한다.
- GitHub Actions 결과의 `huyanghannun-preview-static` 아티팩트를 내려받아 별도 웹서버에서 실행하거나 **별도 Preview 전용 프로젝트**에 업로드한다.
- 기본 Preview는 키 없이 OSM 개발 지도를 사용한다. 실제 네이버 지도 Preview에는 정확한 Preview 호스트를 NCP Web 서비스 URL에 등록한 뒤 해당 서비스의 공개 Client ID를 빌드 환경 `HUYANG_NAVER_CLIENT_ID`로 전달한다. Client Secret 금지. 운영/돌봄한눈 인증정보 재사용 금지.
- 공개 업로드는 인증되지 않은 누구나 볼 수 있으므로 실제 데이터 외 개인 정보나 자격 증명을 추가하지 말 것.
- 원본 Worker GZIP/manifest의 고정 버전과 SHA-256 검증을 계속 사용한다.
