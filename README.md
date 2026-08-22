# 간단 게시판

Cloudflare Workers와 D1 데이터베이스를 사용하는 간단한 게시판입니다.

## 기능

- 게시글 등록, 목록, 상세 보기, 삭제
- 제목·내용의 빈 입력 차단과 길이 제한
- 한국어 형식의 작성 시간과 줄바꿈 표시
- 모든 방문자가 공유하는 Cloudflare D1 저장소
- 사용자 입력을 HTML로 해석하지 않는 안전한 텍스트 렌더링

## 구성

- 정적 화면: `index.html`, `styles.css`, `app.js`
- API Worker: `worker.js`
- D1 테이블 정의: `migrations/0001_create_posts.sql`
- Cloudflare 설정: `wrangler.jsonc`

## 배포 전 D1 준비

이 프로젝트는 `my-board-db` D1 데이터베이스와 `DB` 바인딩을 사용합니다.
데이터베이스를 만든 뒤 아래 명령으로 원격 테이블을 한 번 생성합니다.

```powershell
npx.cmd wrangler d1 migrations apply my-board-db --remote
```

그 후 `main` 브랜치에 푸시하면 Cloudflare의 Git 연동 배포가 Worker와 정적 화면을 갱신합니다.

## 데이터 보관

기존 버전의 브라우저 `localStorage` 게시글은 D1으로 자동 이전되지 않습니다.
배포 후 새로 등록하는 글부터 D1에 저장되어 모든 방문자에게 공유됩니다.
