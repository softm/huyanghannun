# 휴양림한눈

전국 자연휴양림 지도 검색, 객실 비교, 공식 예약 연결을 제공하는 웹/PWA.
데이터 및 API는 softm/huyanghannun-worker에서 관리한다.
공실 확인이 불가능하면 예약 가능으로 표시하지 않는다.

### 0.4.3 workspace candidate (Draft)
- Library candidate pinned by commit and all 21 runtime file hashes; no tag or publication.
- Desktop: edge-to-edge 64px header, responsive 30% left search/list panel, map occupies remaining rectangle, 27vw right detail dock, map info overlay, card metrics, fixed detail actions. Mobile existing sheet and safe-area behavior retained.
- Public data and reservation semantics unchanged. No fabricated forest photographs or real-time room availability.
- Compare screenshots at 2048×1071 and 390×844; live SDK and mock SDK must be reported separately. A tile response alone is not sufficient: decoded tile coverage and selected marker visibility must be verified.
- The deployment workflow is still guarded on main; this PR only builds an isolated artifact.
