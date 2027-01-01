import { h, art, button, store, sound, nextRandom, createVoice, playerStepper, voiceLog } from './core.js';
import { headCount } from './logic.js';
import liar from './games/liar.js';
import apt from './games/apt.js';
import timer from './games/timer.js';
import wheel from './games/wheel.js';
import { VERSION } from './version.js';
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
import curl from './games/curl.js';
import shell from './games/shell.js';
import traitor from './games/traitor.js';
import alone from './games/alone.js';
import wire from './games/wire.js';
import drop from './games/drop.js';
import rank from './games/rank.js';
import { TALK_GAMES, freshTalk } from './games/talk.js';
import { setupKeyboard } from './keyboard.js';

// 새 게임은 js/games/ 에 파일을 만들고 여기와 sw.js 의 FILES 에 추가한다
// 벌칙 룰렛(wheel)은 게임이 아니라 어느 화면에서든 열었다 닫는 도구다
const GAMES = [liar, apt, timer, subway, bomb, updown, croc, race, barrel, chosung, balloon, seven, count31, quiz, mine, finger, color, curl, shell, traitor, alone, wire, drop, rank];
// 폰 없이 말로 하는 게임은 목록에 없고 랜덤 게임으로만 나온다
const ALL = [...GAMES, ...TALK_GAMES];
const HOME_HINT = '게임 이름이나 “여섯 명”을 말하세요. “랜덤 게임”, “설정”';

const view = document.getElementById('view');
const wheelView = document.getElementById('wheel-view');
const back = document.getElementById('back');
const dice = document.getElementById('dice');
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
}, (list) => !wheelOpen && !!current?.isAnswer?.(list), (list) => { if (!wheelOpen) current?.hearing?.(list); }, () => (wheelOpen ? null : current?.tokens));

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
  const game = ALL.find((g) => g.id === screen);
  back.hidden = screen === 'home' && !wheelOpen;
  back.textContent = wheelOpen && screen !== 'home' ? '← 하던 게임' : '← 목록';
  dice.hidden = !game || !!wheelOpen;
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
// 길게 눌러도 "모두 선택" 같은 메뉴가 뜨지 않게 한다. 글자를 쓰는 칸은 그대로 둔다
document.addEventListener('contextmenu', (e) => { if (!e.target.closest?.('input, textarea')) e.preventDefault(); });
window.addEventListener('popstate', closeWheel);

function open(id) {
  closeWheel();
  current?.unmount?.();
  current = null;
  screen = id;
  view.replaceChildren();
  view.scrollTop = 0;
  window.scrollTo(0, 0);
  const game = ALL.find((g) => g.id === id);
  showHeader();
  if (game) current = game.mount(view, voice) || null;
  else if (id === 'settings') settings();
  else home();
}

/** 휴대폰의 뒤로 가기 버튼이 게임 목록으로 돌아오게 주소(#)로 화면을 관리한다 */
const route = () => {
  const id = location.hash.slice(1);
  open(id === 'settings' || ALL.some((g) => g.id === id) ? id : 'home');
};
const go = (id) => { location.hash = id === 'home' ? '' : id; };
window.addEventListener('hashchange', route);
dice.onclick = nextRandom;
back.onclick = () => (wheelOpen ? history.back() : go('home'));

function home() {
  headStepper = playerStepper();
  view.append(
    h('header', { class: 'hero' }, art('hero', 104), h('div', {}, h('h1', { class: 'title' }, '짠짠'), h('p', { class: 'muted' }, '술자리 게임 모음'))),
    randomBox(),
    button('🪑 자리 바꾸기', () => { sound.unlock(); freshTalk(); go('talk-seat'); }, 'purple'),
    ...[installCard()].filter(Boolean),
    headStepper.el,
    h('div', { class: 'grid' }, ordered().map((g) => h('button', { class: 'game', style: `--c:${g.color}`, onclick: () => { sound.unlock(); go(g.id); } },
      h('img', { src: `img/${g.id}.jpg`, alt: '', width: 140, height: 105 }),
      h('b', {}, g.name), h('span', {}, g.desc)))),
    h('button', { class: 'penalty-card', type: 'button', onclick: openWheel }, h('img', { src: 'img/wheel.jpg', alt: '', width: 72, height: 72 }),
      h('span', {}, h('b', {}, '벌칙 룰렛'), h('small', {}, '게임이 끝나면 바로 돌려요. 벌칙은 여기서 미리 정해요.'))),
    button('설정', () => go('settings'), 'dark'));
}

/** 게임 하나를 뽑아 바로 연다. 방금 뽑은 게임은 연달아 나오지 않는다. 뺀 게임만 저장해서 새로 생긴 게임은 저절로 들어온다 */
let lastPick = '', rollNext = false;
document.addEventListener('random-next', () => {
  sound.hush();
  rollNext = true;
  if (screen !== 'home') return go('home');
  // 목록에서 연 룰렛은 주소가 안 바뀌므로 직접 닫고 다시 그린다
  if (wheelOpen) history.back();
  open('home');
});
function randomBox() {
  let off = store.get('random-off', []);
  const inside = () => ALL.filter((g) => !off.includes(g.id));
  const name = h('b', {}), note = h('small', {});
  const el = h('button', { class: 'penalty-card random-card', type: 'button', onclick: roll }, h('i', {}, '🎲'), h('span', {}, name, note));
  const range = button('', () => { list.hidden = !list.hidden; draw(); }, 'dark');
  const list = h('div', { class: 'random-range', hidden: true });
  function change(next) { off = next; store.set('random-off', off); draw(); }
  function draw() {
    const n = inside().length;
    name.textContent = '랜덤 게임';
    note.textContent = n ? '뭐 할지 못 정했으면 여기!' : '아래에서 게임을 하나 이상 골라 주세요';
    el.disabled = !n;
    range.textContent = `랜덤에 나올 게임 ${n}/${ALL.length}개 ${list.hidden ? '고르기 ▼' : '닫기 ▲'}`;
    const ids = (games) => games.map((g) => g.id);
    const group = (title, games) => h('div', {},
      h('div', { class: 'range-head' }, h('b', {}, `${title} ${games.filter((g) => !off.includes(g.id)).length}/${games.length}`),
        button('켜기', () => change(off.filter((id) => !ids(games).includes(id))), 'dark'), button('끄기', () => change([...new Set([...off, ...ids(games)])]), 'dark')),
      h('div', { class: 'chips' }, games.map((g) => {
        const on = !off.includes(g.id);
        return h('button', { type: 'button', class: 'chip' + (on ? ' on' : ''), 'aria-pressed': String(on), onclick: () => change(on ? [...off, g.id] : off.filter((id) => id !== g.id)) }, g.name);
      })));
    list.replaceChildren(group('폰으로 하는 게임', ordered()), group('말로 하는 게임', TALK_GAMES));
  }
  function roll() {
    sound.unlock();
    const all = inside(), fresh = all.filter((g) => g.id !== lastPick), pool = fresh.length ? fresh : all;
    const any = () => pool[Math.floor(Math.random() * pool.length)], pick = any();
    el.disabled = range.disabled = true; list.hidden = true;
    note.textContent = '두구두구…';
    let step = 0;
    const next = () => {
      if (!el.isConnected) return; // 그사이 다른 화면으로 갔다
      if (step++ < 14) { name.textContent = any().name; sound.beep(600 + step * 30, 0, 0.04, 'square'); setTimeout(next, 45 + step * 9); return; }
      name.textContent = pick.name + '!'; note.textContent = '이 게임으로 시작해요';
      // 말로 하는 게임은 화면이 열리면서 조건까지 읽는다
      if (!TALK_GAMES.includes(pick)) sound.say(`${pick.name}! ${pick.desc}`);
      el.classList.add('picked');
      sound.beep(880, 0, 0.12); sound.beep(1320, 0.12, 0.3); navigator.vibrate?.(80);
      setTimeout(() => { if (el.isConnected) { lastPick = pick.id; freshTalk(); go(pick.id); } }, 1000);
    };
    next();
  }
  draw();
  if (rollNext) { rollNext = false; setTimeout(() => { if (el.isConnected && !el.disabled) roll(); }, 250); }
  return h('div', { class: 'random-box' }, el, range, list);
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
  const version = h('p', { class: 'muted', role: 'status' }, '지금 버전 ' + VERSION);
  view.append(h('h1', {}, '설정'), h('h2', {}, '게임 순서'), list,
    voiceReport(),
    h('h2', {}, '새 게임 알림'),
    h('p', { class: 'muted' }, '새 버전이 올라오면 앱 위쪽에 업데이트 버튼이 떠요. 앱을 닫아 둔 동안의 알림은 휴대폰 상황에 따라 늦거나 안 올 수 있어요.'),
    button('알림 켜기', async () => { status.textContent = await enableAlerts(); }, 'lime'),
    status,
    h('h2', {}, '업데이트'), version, button('업데이트 확인', () => updateNow((text) => { version.textContent = text; }), 'dark'));
}

/** 음성인식이 안 될 때 무엇이 들렸는지 복사한다 */
function voiceReport() {
  const guide = h('p', { class: 'muted', role: 'status' }, '게임에서 말을 못 알아들었다면 바로 여기로 와서 복사해 보내 주세요. 기록은 이 휴대폰에만 있고 앱을 닫으면 사라져요.');
  const box = h('textarea', { class: 'text voice-log', readonly: true, hidden: true, 'aria-label': '음성 기록' });
  const copy = async () => {
    if (!voiceLog.length) { guide.textContent = '아직 들은 말이 없어요. 음성을 켜고 게임을 해 본 뒤에 오세요.'; return; }
    box.value = voiceLog.join('\n'); box.hidden = false;
    try { await navigator.clipboard.writeText(box.value); guide.textContent = '복사했어요. 채팅에 붙여 넣어 주세요.'; } catch { box.select(); guide.textContent = '아래 글을 길게 눌러 복사해 주세요.'; }
  };
  return h('div', {}, h('h2', {}, '음성인식이 잘 안 될 때'), guide, button('들은 말 기록 복사', copy, 'dark'), box);
}

// ---- 설치 ----
let installEvent = null;
const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvent = e; });
window.addEventListener('appinstalled', () => { installEvent = null; document.querySelector('.install')?.remove(); });

/** 앱으로 설치하는 버튼. 이미 앱으로 열었으면 없다 */
function installCard() {
  if (installed()) return null;
  const agent = navigator.userAgent, android = /Android/i.test(agent), apple = /iPhone|iPad/i.test(agent);
  const inside = /KAKAOTALK|NAVER|Instagram|FBAN|FBAV|Line\/|DaumApps|; wv\)/i.test(agent); // 다른 앱 안의 작은 창
  const guide = h('p', { class: 'install-guide', role: 'status', hidden: true });
  const tell = (text) => { guide.textContent = text; guide.hidden = false; };
  const act = async () => {
    if (installEvent) {
      const event = installEvent;
      installEvent = null; // 설치 창은 한 번만 띄울 수 있다
      event.prompt();
      const { outcome } = await event.userChoice;
      return tell(outcome === 'accepted' ? '설치하고 있어요. 잠시 뒤 홈 화면을 보세요!' : '나중에 설치하려면 Chrome 메뉴(⋮)에서 “홈 화면에 추가”를 누르세요.');
    }
    if (inside && android) {
      tell('Chrome으로 여는 중이에요. 안 열리면 이 창의 메뉴에서 “다른 브라우저로 열기”를 누르세요.');
      location.href = `intent://${location.host}${location.pathname}#Intent;scheme=https;package=com.android.chrome;end`;
      return;
    }
    tell(apple ? 'Safari로 연 다음, 공유 버튼을 누르고 “홈 화면에 추가”를 고르세요.'
      : android ? 'Chrome 오른쪽 위 메뉴(⋮)에서 “홈 화면에 추가”를 누르세요. 이미 설치했다면 홈 화면의 짠짠 아이콘으로 여세요.'
        : 'Chrome 주소창 오른쪽의 설치 아이콘을 누르세요.');
  };
  return h('div', { class: 'install' }, button(inside && android ? 'Chrome으로 열어서 설치하기' : '📲 앱으로 설치하기', act, 'lime'), guide);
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
    if (has('랜덤게임')) return nextRandom();
    if (has('돌아가기', '뒤로가기', '게임으로')) return history.back();
    return wheelOpen.command({ list, said, text, has });
  }
  if (has('룰렛') && !has('손가락룰렛')) return openWheel();
  if (screen !== 'home' && has('랜덤게임')) return nextRandom();
  if (has('게임목록', '홈으로', '뒤로가기')) return go('home');
  if (screen === 'home') {
    if (has('설정')) return go('settings');
    if (has('자리바꾸')) { freshTalk(); return go('talk-seat'); }
    if (has('랜덤게임', '아무거나')) return document.querySelector('.random-card').click();
    const n = headCount(said);
    if (n) return headStepper.set(n);
    const game = GAMES.find((g) => has(plain(g.name), plain(g.name.replace(/ ?게임/, '')), ...(g.alias || [])));
    if (game) go(game.id);
  } else return current?.command?.({ list, said, text, has });
}

voiceButton.onclick = () => { sound.unlock(); if (voice.on) voice.stop(); else voice.start(); };

// ---- 업데이트 ----
let registration = null, applying = false;
function showUpdate() {
  updateButton.hidden = false;
  updateButton.onclick = applyUpdate;
}
/** 받아 둔 새 버전으로 바꾼다. 바뀌면 controllerchange 에서 화면을 새로 연다 */
function applyUpdate() {
  updateButton.disabled = applying = true;
  if (registration?.waiting) registration.waiting.postMessage('skip-waiting'); else location.reload();
}
function checkUpdate() { registration?.update().catch(() => {}); }

/** 설정의 "업데이트 확인" 버튼. 새 버전이 있으면 다 받을 때까지 기다렸다가 바로 바꾼다 */
async function updateNow(tell) {
  try {
    if (!registration) throw new Error('등록 전');
    tell('확인하는 중…');
    const { version } = await (await fetch('version.json', { cache: 'no-store' })).json();
    if (version === VERSION) return tell('이미 최신 버전이에요.');
    tell(`새 버전 ${version} 을 받는 중…`);
    await registration.update();
    const worker = registration.installing;
    if (worker) await new Promise((done, fail) => { worker.addEventListener('statechange', () => { if (worker.state === 'installed') done(); else if (worker.state === 'redundant') fail(new Error('받기 실패')); }); });
    if (!registration.waiting) return tell('새 버전이 아직 준비 중이에요. 1분쯤 뒤에 다시 눌러 주세요.');
    applyUpdate();
  } catch (e) {
    console.error(e);
    tell('새 버전을 받지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.');
  }
}

async function setupWorker() {
  if (!('serviceWorker' in navigator)) return;
  let controlled = !!navigator.serviceWorker.controller; // 처음 설치할 때는 화면을 새로 열지 않는다
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (controlled || applying) location.reload();
    controlled = true;
  });
  registration = await navigator.serviceWorker.register('sw.js');
  // 지난번에 받아 두고 누르지 않은 새 버전은 앱을 열 때 바로 적용한다
  if (registration.waiting && controlled) return applyUpdate();
  registration.addEventListener('updatefound', () => {
    const worker = registration.installing;
    worker.addEventListener('statechange', () => {
      if (worker.state === 'installed' && navigator.serviceWorker.controller && !applying) showUpdate();
    });
  });
  setInterval(checkUpdate, 30 * 60 * 1000);
}

setupKeyboard(document.getElementById('keyboard'));
keepAwake();
route();
setupWorker();
