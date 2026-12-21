# 휴양림한눈 운영 배포
운영 URL: https://softm.github.io/huyanghannun/
GitHub Pages Source는 GitHub Actions를 사용한다. main push/수동 실행 시 운영 빌드를 생성하고 배포한다. HUYANG_NAVER_CLIENT_ID는 휴양림한눈 전용 공개 Client ID만 repository variable에 설정한다. Secret은 사용하지 않는다.
운영 빌드는 Worker main의 최신 manifest와 versioned GZIP을 로딩하며 SHA-256, 크기, 좌표/ID/건수를 확인한다. 네트워크 장애 시 마지막으로 검증한 데이터만 오프라인 복구한다. 테스트 및 Preview는 기존 고정 스냅샷을 유지한다.
Worker 정기 수집: 매주 월요일 09:00 KST, 검증된 변경만 main에 커밋. Worker D1/R2 및 기존 돌봄한눈 운영 자원은 이 배포에서 사용하지 않는다.
