# 짠짠 — 술자리 게임 웹앱

설치형 웹앱(PWA). 빌드 과정 없이 파일 그대로 배포한다(GitHub Pages).

- 로컬 확인: `node tools/serve.js` → http://localhost:8787
- 검사: `node --test test/logic.test.mjs`
- 게임 추가: `js/games/` 에 파일 작성 → `js/app.js` 의 `GAMES`, `sw.js` 의 `FILES` 에 추가
- 배포: `node tools/release.js 1.1.0 "무엇이 바뀌었는지"` → 커밋 → push (버전을 올려야 휴대폰에 업데이트가 뜬다)

## 남은 일

- 역 이름은 웹 검색으로 모은 자료이며 공식 자료와 대조하지 않았다.
- 앱이 닫혀 있을 때의 알림은 안드로이드의 periodic sync 에 의존해 늦거나 안 올 수 있다. 즉시 알림은 푸시 서버가 필요하다.
