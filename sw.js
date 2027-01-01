// VERSION 은 tools/release.js 가 올린다. 이 값이 바뀌어야 휴대폰이 새 버전을 받는다.
const VERSION = '1.24.0';
const CACHE = 'jjan-' + VERSION;
const FILES = [
  './', 'index.html', 'style.css', 'manifest.webmanifest',
  'js/app.js', 'js/version.js', 'js/core.js', 'js/logic.js', 'js/lines.js', 'js/conditions.js', 'js/topics.js',
  'js/games/liar.js', 'js/games/apt.js', 'js/games/timer.js', 'js/games/wheel.js', 'js/games/subway.js', 'js/games/bomb.js', 'js/games/updown.js', 'js/games/croc.js', 'js/games/race.js', 'js/games/barrel.js', 'js/games/chosung.js', 'js/initials.js', 'js/games/balloon.js', 'js/games/seven.js', 'js/games/count31.js', 'js/games/quiz.js', 'js/spoken.js', 'js/games/mine.js', 'js/games/finger.js', 'js/games/color.js', 'js/games/curl.js', 'js/games/shell.js', 'js/secret.js', 'js/games/traitor.js', 'js/games/alone.js', 'js/games/wire.js', 'js/games/drop.js', 'js/games/rank.js', 'js/games/talk.js', 'js/talks.js', 'js/questions.js', 'js/hangul.js', 'js/keyboard.js', 'js/penalties.js', 'js/quiz.js', 'js/stage3d.js', 'js/barrel3d.js', 'js/balloon3d.js', 'js/vendor/three.module.js', 'js/vendor/three.core.js',
  'img/hero.jpg', 'img/liar.jpg', 'img/apt.jpg', 'img/timer.jpg', 'img/wheel.jpg', 'img/subway.jpg', 'img/bomb.jpg', 'img/boom.jpg', 'img/updown.jpg', 'img/croc.jpg', 'img/crocopen.webp', 'img/crocshut.webp', 'img/race.jpg', 'img/barrel.jpg', 'img/chosung.jpg', 'img/balloon.jpg', 'img/seven.jpg', 'img/count31.jpg', 'img/quiz.jpg', 'img/mine.jpg', 'img/minetiles.jpg', 'img/mineboom.jpg', 'img/finger.jpg', 'img/color.jpg', 'img/curl.jpg', 'img/shell.jpg', 'img/traitor.jpg', 'img/alone.jpg', 'img/wire.jpg', 'img/drop.jpg', 'img/rank.jpg', 'img/talk.jpg', 'img/table.jpg', 'img/glass.png', 'img/cups.jpg', 'img/cupssad.jpg',
  'img/icon-192.png', 'img/icon-512.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('jjan-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('message', (e) => { if (e.data === 'skip-waiting') self.skipWaiting(); });

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.endsWith('version.json')) return;
  e.respondWith(caches.open(CACHE).then((c) => c.match(e.request, { ignoreSearch: true })).then((hit) => hit || fetch(e.request)));
});

// 홈 화면에 설치한 안드로이드에서, 앱이 닫혀 있을 때 새 버전이 있는지 가끔 확인한다
self.addEventListener('periodicsync', (e) => {
  if (e.tag === 'check-version') e.waitUntil(notifyIfNew());
});

async function notifyIfNew() {
  const res = await fetch('version.json', { cache: 'no-store' });
  const { version, note } = await res.json();
  if (version === VERSION) return;
  await self.registration.showNotification('짠짠 새 버전이 나왔어요', { body: note, icon: 'img/icon-192.png', tag: 'jjan-' + version });
}

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.openWindow('./'));
});
