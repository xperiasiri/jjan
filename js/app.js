import { h, art, button, store, sound, createVoice, playerStepper } from './core.js';
import { headCount } from './logic.js';
import liar from './games/liar.js';
import apt from './games/apt.js';
import timer from './games/timer.js';
import wheel from './games/wheel.js';
import subway from './games/subway.js';
import bomb from './games/bomb.js';
import updown from './games/updown.js';
import croc from './games/croc.js';
import race from './games/race.js';
import barrel from './games/barrel.js';
import chosung from './games/chosung.js';
import balloon from './games/balloon.js';
import seven from './games/seven.js';
import count31 from './games/count31.js';
import quiz from './games/quiz.js';
import mine from './games/mine.js';
import finger from './games/finger.js';
import color from './games/color.js';

// 새 게임은 js/games/ 에 파일을 만들고 여기와 sw.js 의 FILES 에 추가한다
// 벌칙 룰렛(wheel)은 게임이 아니라 어느 화면에서든 열었다 닫는 도구다
const GAMES = [liar, apt, timer, subway, bomb, updown, croc, race, barrel, chosung, balloon, seven, count31, quiz, mine, finger, color];
const HOME_HINT = '게임 이름이나 “여섯 명”을 말하세요. “설정”';

const view = document.getElementById('view');
const wheelView = document.getElementById('wheel-view');
const back = document.getElementById('back');
const voiceButton = document.getElementById('voice');
const voiceBox = document.getElementById('voice-box');
const hintEl = document.getElementById('voice-hint');
const heardEl = document.getElementById('voice-heard');
const micEl = h('b', { class: 'mic' });
voiceBox.prepend(micEl);
const updateButton = document.getElementById('update');

let current = null, screen = 'home', wakeLock = null, wheelOpen = null, headStepper = null;

const voice = createVoice(onSpeech, (on, message) => {
  voiceButton.textContent = on ? '음성 끄기' : '음성 켜기';
  voiceButton.classList.toggle('on', on);
  voiceBox.hidden = !on && !message;
  micEl.hidden = !on;
  heardEl.textContent = message;
}, (ready) => {
  micEl.textContent = ready ? '지금 말하세요' : '잠깐만요…';
  micEl.classList.toggle('ready', ready);
}, (list) => !wheelOpen && !!current?.isAnswer?.(list), (list) => { if (!wheelOpen) current?.hearing?.(list); });

function ordered() {
  const saved = store.get('order', []);
  const known = saved.map((id) => GAMES.find((g) => g.id === id)).filter(Boolean);
  return [...known, ...GAMES.filter((g) => !known.includes(g))];
}

async function keepAwake() {
  try { wakeLock = await navigator.wakeLock?.request('screen'); } catch { wakeLock = null; }
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') { keepAwake(); checkUpdate(); }
});

function showHeader() {
  const game = GAMES.find((g) => g.id === screen);
  back.hidden = screen === 'home' && !wheelOpen;
  back.textContent = wheelOpen && screen !== 'home' ? '← 하던 게임으로' : '← 게임 목록';
  hintEl.textContent = wheelOpen ? wheel.hint + ', “돌아가기”' : game ? game.hint + ', “벌칙 룰렛”' : screen === 'settings' ? '“게임 목록”' : HOME_HINT;
}

/** 하던 게임은 숨기기만 하므로 룰렛을 닫으면 그대로 이어진다 */
function openWheel() {
  if (wheelOpen) return;
  sound.hush();
  view.hidden = true;
  wheelView.hidden = false;
  wheelOpen = wheel.mount(wheelView);
  // 휴대폰의 뒤로 가기로도 룰렛만 닫히게 기록을 하나 쌓는다
  history.pushState({ wheel: true }, '');
  window.scrollTo(0, 0);
  showHeader();
}
function closeWheel() {
  if (!wheelOpen) return;
  wheelOpen.unmount();
  wheelOpen = null;
  wheelView.replaceChildren();
  wheelView.hidden = true;
  view.hidden = false;
  window.scrollTo(0, 0);
  showHeader();
}
document.addEventListener('open-wheel', openWheel);
window.addEventListener('popstate', closeWheel);

function open(id) {
  closeWheel();
  current?.unmount?.();
  current = null;
  screen = id;
  view.replaceChildren();
  view.scrollTop = 0;
  window.scrollTo(0, 0);
  const game = GAMES.find((g) => g.id === id);
  showHeader();
  if (game) current = game.mount(view, voice) || null;
  else if (id === 'settings') settings();
  else home();
}

/** 휴대폰의 뒤로 가기 버튼이 게임 목록으로 돌아오게 주소(#)로 화면을 관리한다 */
const route = () => {
  const id = location.hash.slice(1);
  open(id === 'settings' || GAMES.some((g) => g.id === id) ? id : 'home');
};
const go = (id) => { location.hash = id === 'home' ? '' : id; };
window.addEventListener('hashchange', route);
back.onclick = () => (wheelOpen ? history.back() : go('home'));

function home() {
  headStepper = playerStepper();
  view.append(
    h('header', { class: 'hero' }, art('hero', 104), h('div', {}, h('h1', { class: 'title' }, '짠짠'), h('p', { class: 'muted' }, '술자리 게임 모음'))),
    headStepper.el,
    h('div', { class: 'grid' }, ordered().map((g) => h('button', { class: 'game', style: `--c:${g.color}`, onclick: () => { sound.unlock(); go(g.id); } },
      h('img', { src: `img/${g.id}.jpg`, alt: '', width: 140, height: 105 }),
      h('b', {}, g.name), h('span', {}, g.desc)))),
    h('button', { class: 'penalty-card', type: 'button', onclick: openWheel }, h('img', { src: 'img/wheel.jpg', alt: '', width: 72, height: 72 }),
      h('span', {}, h('b', {}, '벌칙 룰렛'), h('small', {}, '게임이 끝나면 바로 돌려요. 벌칙은 여기서 미리 정해요.'))),
    button('설정', () => go('settings'), 'dark'));
}

function settings() {
  const list = h('div', { class: 'orders' });
  function draw() {
    const games = ordered();
    list.replaceChildren(...games.map((g, i) => {
      const move = (d) => () => {
        const ids = games.map((x) => x.id);
        const j = i + d;
        if (j < 0 || j >= ids.length) return;
        [ids[i], ids[j]] = [ids[j], ids[i]];
        store.set('order', ids);
        draw();
      };
      return h('div', { class: 'order' }, h('span', {}, `${i + 1}. ${g.name}`),
        h('button', { 'aria-label': g.name + ' 위로', onclick: move(-1) }, '▲'),
        h('button', { 'aria-label': g.name + ' 아래로', onclick: move(1) }, '▼'));
    }));
  }
  draw();
  const status = h('p', { class: 'muted', role: 'status' }, window.Notification?.permission === 'granted' ? '알림이 켜져 있어요.' : '');
  view.append(h('h1', {}, '설정'), h('h2', {}, '게임 순서'), list,
    voicePicker(),
    h('h2', {}, '새 게임 알림'),
    h('p', { class: 'muted' }, '새 버전이 올라오면 앱 위쪽에 업데이트 버튼이 떠요. 앱을 닫아 둔 동안의 알림은 휴대폰 상황에 따라 늦거나 안 올 수 있어요.'),
    button('알림 켜기', async () => { status.textContent = await enableAlerts(); }, 'lime'),
    status,
    h('p', { class: 'muted' }, '버전 ' + (store.get('version', '') || '확인 중')));
}

/** 휴대폰에 설치된 한국어 목소리 중에서 고른다 */
function voicePicker() {
  const select = h('select', { class: 'text', 'aria-label': '읽어 주는 목소리' });
  const box = h('div', {}, h('h2', {}, '읽어 주는 목소리'), h('div', { class: 'row' }, select, button('미리 듣기', () => sound.say('아파트 게임, 칠 층!'), 'small')));
  const fill = () => {
    const voices = sound.koreanVoices();
    box.hidden = voices.length < 2; // 하나뿐이면 골라도 똑같다
    select.replaceChildren(h('option', { value: '' }, '자동'), ...voices.map((v, i) => h('option', { value: v.name }, `목소리 ${i + 1} · ${v.name}`)));
    select.value = store.get('voice-name', '');
  };
  fill();
  window.speechSynthesis?.addEventListener('voiceschanged', fill, { once: true });
  select.onchange = () => store.set('voice-name', select.value);
  return box;
}

async function enableAlerts() {
  if (!window.Notification || !navigator.serviceWorker) return '이 브라우저는 알림을 지원하지 않아요.';
  if (await Notification.requestPermission() !== 'granted') return '알림 권한이 허용되지 않았어요.';
  try {
    const reg = await navigator.serviceWorker.ready;
    await reg.periodicSync.register('check-version', { minInterval: 12 * 60 * 60 * 1000 });
    return '알림을 켰어요.';
  } catch {
    return '알림을 켰어요. 홈 화면에 설치하면 닫혀 있을 때도 새 버전을 확인해요.';
  }
}

const plain = (name) => name.replace(/[\s?!]/g, '');
function onSpeech(list) {
  const said = list[0];
  const text = said.replace(/\s/g, '');
  const has = (...words) => list.some((x) => words.some((w) => x.replace(/\s/g, '').includes(w)));
  heardEl.textContent = '들은 말: ' + said;
  if (wheelOpen) {
    if (has('돌아가기', '뒤로가기', '게임으로')) return history.back();
    return wheelOpen.command({ list, said, text, has });
  }
  if (has('룰렛') && !has('손가락룰렛')) return openWheel();
  if (has('게임목록', '홈으로', '뒤로가기')) return go('home');
  if (screen === 'home') {
    if (has('설정')) return go('settings');
    const n = headCount(said);
    if (n) return headStepper.set(n);
    const game = GAMES.find((g) => has(plain(g.name), plain(g.name.replace(/ ?게임/, ''))));
    if (game) go(game.id);
  } else current?.command?.({ list, said, text, has });
}

voiceButton.onclick = () => { sound.unlock(); if (voice.on) voice.stop(); else voice.start(); };

// ---- 업데이트 ----
let registration = null;
function showUpdate(worker) {
  updateButton.hidden = false;
  updateButton.onclick = () => { updateButton.disabled = true; worker.postMessage('skip-waiting'); };
}
function checkUpdate() { registration?.update().catch(() => {}); }

async function setupWorker() {
  if (!('serviceWorker' in navigator)) return;
  const hadController = !!navigator.serviceWorker.controller;
  registration = await navigator.serviceWorker.register('sw.js');
  if (registration.waiting && hadController) showUpdate(registration.waiting);
  registration.addEventListener('updatefound', () => {
    const worker = registration.installing;
    worker.addEventListener('statechange', () => {
      if (worker.state === 'installed' && navigator.serviceWorker.controller) showUpdate(worker);
    });
  });
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloaded || !hadController) return;
    reloaded = true;
    location.reload();
  });
  setInterval(checkUpdate, 30 * 60 * 1000);
}

fetch('version.json', { cache: 'no-store' }).then((r) => r.json()).then((v) => {
  // 업데이트를 적용하기 전에는 실행 중인 버전을 그대로 보여 준다
  if (!navigator.serviceWorker?.controller || !store.get('version', '')) store.set('version', v.version);
}).catch(() => {});

keepAwake();
route();
setupWorker();
