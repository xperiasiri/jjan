import { h, art, button, penaltyButton, sound, players, store } from '../core.js';
import { rand, shuffle } from '../logic.js';
import { SIZE, LEVELS, CARDS, squares, editable, cellAt, walk } from '../marble.js';

const COLORS = ['#ff6b6b', '#6fd6ff', '#d4ff3f', '#c6a6ff', '#ffc94d', '#7ee0a1', '#ff9ad5', '#ff9a5c', '#8fb4ff', '#f2f0ff', '#5fe0d0', '#e0b98a'];
const TINT = { self: '#ff7d7d', other: '#ffb86b', rest: '#7ee0a1', key: '#ffd84d', wheel: '#c6a6ff', again: '#6fd6ff', back: '#8fb4ff', travel: '#6fd6ff', island: '#5fe0d0', store: '#ff9ad5' };
/** 주사위 눈 자리(3 × 3 칸 번호) */
const PIPS = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
/** 숫자가 앞으로 오게 하는 회전 */
const FACE = [[], [0, 0], [0, -90], [-90, 0], [90, 0], [0, 90], [0, 180]];

export default {
  id: 'marble', name: '주루마블', desc: '굴리고, 걸리면 마시기', color: '#ffc94d',
  hint: '“굴려”, “다음”이라고 말하세요',
  mount(root) {
    let level = store.get('marble-level', 'normal'), custom = store.get('marble-custom', {});
    // stage: setup → roll(굴릴 차례) → move(움직이는 중) → card(걸린 칸을 하는 중) → travel(갈 칸 고르기)
    let stage = 'setup', board = [], game = null, deck = [], again = false, timers = [], ui = {}, spins = 0;
    const halt = () => { timers.forEach(clearTimeout); timers = []; };
    const later = (f, ms) => timers.push(setTimeout(f, ms));
    const me = () => game.people[game.turn];
    const save = () => store.set('marble-game', game);
    const pawn = (i) => h('span', { class: 'pawn', style: `--c:${COLORS[i]};background-position:${(i % 4) * 100 / 3}% ${Math.floor(i / 4) * 50}%` }, h('b', {}, String(i + 1)));

    function setup() {
      halt(); stage = 'setup';
      const saved = store.get('marble-game', null);
      root.replaceChildren(...[h('h1', {}, '주루마블'), art('marble', 150),
        h('p', { class: 'muted center' }, '폰을 가운데 두고 주사위를 굴려요. 걸린 칸대로 하고 다음 사람에게! 끝은 없으니 그만하고 싶을 때 그만두세요.'),
        saved?.people.length === players() && button(`하던 판 이어서 하기 (${saved.turn + 1}번 차례)`, () => { game = saved; open(); }, 'green'),
        h('p', { class: 'muted center' }, '술의 세기'),
        h('div', { class: 'row' }, Object.entries(LEVELS).map(([id, [name, amounts]]) => h('button', {
          class: 'btn choice' + (id === level ? ' on' : ''), type: 'button', 'aria-pressed': String(id === level),
          onclick: () => { level = id; store.set('marble-level', id); setup(); }
        }, name, h('small', {}, amounts.join('·'))))),
        button('새로 시작하기', begin, saved?.people.length === players() ? '' : 'green'),
        button('칸 내용 바꾸기', edit, 'dark')].filter(Boolean));
    }
    function edit() {
      stage = 'setup';
      const plain = squares(level);
      root.replaceChildren(h('h1', {}, '칸 내용 바꾸기'), h('p', { class: 'muted' }, '비워 두면 원래 칸이에요.'),
        ...plain.map((s, i) => editable(i) && h('label', { class: 'marble-edit' }, h('span', {}, s.name), h('input', {
          class: 'text', maxlength: 20, value: custom[i] || '', placeholder: s.name, 'aria-label': s.name + ' 칸',
          oninput: (e) => { const v = e.target.value.trim(); if (v) custom[i] = v; else delete custom[i]; store.set('marble-custom', custom); }
        }))).filter(Boolean),
        button('다 바꿨어요', setup, 'green'), button('모두 원래대로', () => { custom = {}; store.set('marble-custom', custom); edit(); }, 'dark'));
    }
    function begin() {
      game = { turn: 0, barrel: 0, people: Array.from({ length: players() }, () => ({ at: 0, skip: false, double: false, knight: 0, shield: 0 })) };
      open();
    }
    function open() {
      halt(); sound.unlock();
      board = squares(level, custom);
      const cube = h('div', { class: 'cube' }, [1, 2, 3, 4, 5, 6].map((n) => h('div', { class: 'face f' + n }, Array.from({ length: 9 }, (_, i) => h('i', { class: PIPS[n].includes(i) ? 'on' : '' })))));
      ui = {
        cube, turn: h('div', { class: 'marble-turn', role: 'status' }), barrel: h('div', { class: 'marble-barrel' }),
        cells: board.map((s, i) => {
          const [x, y] = cellAt(i);
          return h('button', { class: 'cell', type: 'button', 'data-i': i, disabled: true, style: `grid-area:${y + 1}/${x + 1};--c:${TINT[s.kind]}`, onclick: () => travelTo(i) },
            h('i', { style: `background-position:${(s.icon % 4) * 100 / 3}% ${Math.floor(s.icon / 4) * 100 / 3}%` }), h('span', { class: s.name.length > 10 ? 'long' : null }, s.name));
        }),
        pawns: game.people.map((_, i) => pawn(i)), panel: h('div', { class: 'panel marble-panel' })
      };
      const middle = h('button', { class: 'marble-middle', type: 'button', 'aria-label': '주사위 굴리기', onclick: roll }, ui.turn, h('div', { class: 'dice' }, cube), ui.barrel);
      root.replaceChildren(h('div', { class: 'marble-board' }, ui.cells, middle, h('div', { class: 'pawns' }, ui.pawns)), ui.panel);
      window.scrollTo(0, 0);
      place(); ready();
    }
    /** 말을 자리에 놓는다. 한 칸에 여럿이면 조금씩 비켜 선다 */
    function place() {
      ui.pawns.forEach((el, i) => {
        const at = game.people[i].at, here = game.people.map((p, k) => (p.at === at ? k : -1)).filter((k) => k >= 0);
        const [x, y] = cellAt(at), n = here.indexOf(i), many = here.length;
        const cols = many > 6 ? 4 : many > 2 ? 3 : 2, rows = Math.ceil(many / cols), gap = cols === 4 ? 4 : 5.2;
        const inRow = Math.floor(n / cols) === rows - 1 ? many - (rows - 1) * cols : cols;
        const dx = (n % cols - (inRow - 1) / 2) * gap, dy = (Math.floor(n / cols) - (rows - 1) / 2) * (rows > 2 ? 4.4 : 6);
        el.classList.toggle('mid', many > 2 && many <= 6); el.classList.toggle('small', many > 6);
        el.style.left = (x + 0.5) * 100 / 6 + dx + '%';
        el.style.top = (y + 0.42) * 100 / 6 + dy + '%';
        el.classList.toggle('on', i === game.turn);
      });
      ui.cells.forEach((c, i) => c.classList.toggle('here', i === me().at));
      ui.barrel.textContent = `술 창고 ${game.barrel}모금`;
    }
    function ready() {
      stage = 'roll'; again = false; save();
      const p = me(), has = [p.knight && `흑기사 ${p.knight}장`, p.shield && `방패 ${p.shield}장`, p.double && '다음 벌칙 두 배'].filter(Boolean);
      ui.turn.replaceChildren(h('b', { style: `color:${COLORS[game.turn]}` }, `${game.turn + 1}번`), ' 차례');
      ui.panel.replaceChildren(...[button('주사위 굴리기', roll, 'lime tall'), has.length && h('p', { class: 'muted center' }, '갖고 있어요: ' + has.join(', ')), button('그만하기', setup, 'dark')].filter(Boolean));
      place();
    }
    function roll() {
      if (stage !== 'roll') return;
      stage = 'move';
      sound.unlock(); sound.hush();
      const n = rand(1, 6), [x, y] = FACE[n];
      spins++;
      ui.cube.style.transform = `rotateX(${x + spins * 720}deg) rotateY(${y + spins * 360}deg)`;
      for (let i = 0; i < 6; i++) sound.beep(300 + rand(0, 200), i * 0.12, 0.05, 'square');
      ui.panel.replaceChildren(h('p', { class: 'marble-title' }, '데굴데굴…'));
      later(() => {
        sound.beep(880, 0, 0.15, 'triangle'); navigator.vibrate?.(40);
        ui.panel.replaceChildren(h('p', { class: 'marble-title' }, `${n}!`));
        go(n);
      }, 1000);
    }
    /** 한 칸씩 걸어가고, 도착한 칸을 펼친다 */
    function go(steps) {
      stage = 'move';
      const { path, lap } = walk(me().at, steps);
      path.forEach((at, i) => later(() => {
        me().at = at; place();
        ui.pawns[game.turn].animate?.([{ transform: 'translate(-50%,-50%)' }, { transform: 'translate(-50%,-95%) scale(1.25)' }, { transform: 'translate(-50%,-50%)' }], 220);
        sound.beep(520 + i * 60, 0, 0.06, 'triangle');
      }, 350 + i * 260));
      later(() => land(lap), 350 + path.length * 260 + 250);
    }
    /** 내용 카드를 펼친다. actions 가 없으면 "다음 사람" */
    function show(title, text, { lap = false, actions = null, color = '#ffc94d', icon } = {}) {
      stage = 'card';
      const next = button(again ? '한 번 더 굴리기' : '다음 사람', finish, 'lime tall');
      ui.panel.replaceChildren(...[
        h('div', { class: 'marble-card', role: 'status', style: `--c:${color}` },
          ...[lap && h('p', { class: 'marble-lap' }, '한 바퀴 보너스! 한 명을 골라 마시게 하세요'),
            icon !== undefined && h('i', { class: 'marble-icon', style: `background-position:${(icon % 4) * 100 / 3}% ${Math.floor(icon / 4) * 100 / 3}%` }),
            h('p', { class: 'marble-title' }, title), text && h('p', { class: 'center' }, text)].filter(Boolean)),
        ...(actions || [next])].filter(Boolean));
      ui.panel.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
    function land(lap = false) {
      const s = board[me().at], look = { lap, color: TINT[s.kind], icon: s.icon };
      if (lap) game.barrel++;
      sound.say(s.name + '!');
      if (s.kind === 'self') return drink(s.name, s.text, look);
      if (s.kind === 'store') {
        const n = game.barrel;
        game.barrel = 0; place();
        return n ? drink('술 창고!', `쌓여 있던 ${n}모금을 전부 받아요!`, look, false) : show('술 창고', '텅 비었어요. 다행이다!', look);
      }
      if (s.kind === 'key') return show('황금열쇠!', '카드를 뽑으세요', { ...look, actions: [button('카드 뽑기', () => draw(), 'yellow tall')] });
      if (s.kind === 'wheel') return show(s.name, s.text, { ...look, actions: [penaltyButton(), button('다음 사람', finish, 'lime tall')] });
      if (s.kind === 'travel') { show(s.name, s.text, { ...look, actions: [] }); stage = 'travel'; ui.cells.forEach((c, i) => { c.disabled = i === me().at; }); return; }
      if (s.kind === 'back') { show(s.name, s.text, { ...look, actions: [] }); stage = 'move'; return later(() => go(-3), 1100); }
      if (s.kind === 'island') me().skip = true;
      if (s.kind === 'again') again = true;
      if (s.kind === 'other' && !s.custom) game.barrel++;
      place();
      if (s.kind === 'other') cheer(); else sound.beep(990, 0, 0.12, 'triangle');
      show(s.name + (s.kind === 'other' ? '!' : ''), s.text, look);
    }
    const cheer = () => { sound.beep(784, 0, 0.1, 'triangle'); sound.beep(1047, 0.1, 0.2, 'triangle'); navigator.vibrate?.(80); };

    /** 걸린 사람이 마시는 벌칙. 쿠폰이 있으면 쓸 수 있다 */
    function drink(title, text, look, fill = true) {
      const p = me(), twice = p.double;
      p.double = false;
      if (fill) game.barrel++;
      place();
      sound.buzz(); navigator.vibrate?.([120, 60, 200]);
      show(title + (twice ? ' × 2' : ''), text + (twice ? ' 두 배 저주까지!' : ''), { ...look, actions: [
        p.knight > 0 && button(`흑기사 쿠폰 쓰기 (${p.knight}장)`, () => { p.knight--; cheer(); show('흑기사!', '한 명을 골라 대신 마시게 하세요.', { ...look, lap: false }); }, 'yellow'),
        p.shield > 0 && button(`방패 쿠폰 쓰기 (${p.shield}장)`, () => { p.shield--; cheer(); show('막았다!', '이번 벌칙은 없던 일로!', { ...look, lap: false }); }, 'blue'),
        button('다음 사람', finish, 'lime tall')
      ].filter(Boolean) });
    }
    function draw() {
      if (stage !== 'card') return;
      if (!deck.length) deck = shuffle(CARDS.map((_, i) => i));
      const c = CARDS[deck.pop()], p = me();
      sound.beep(1175, 0, 0.1, 'triangle'); sound.beep(1568, 0.1, 0.25, 'triangle');
      sound.hush(); sound.say(c.name);
      const move = { start: () => { p.at = 0; }, island: () => { p.at = 5; }, store: () => { p.at = 10; } }[c.act];
      const steps = { ahead: 3, behind: -2 }[c.act];
      if (c.act === 'knight' || c.act === 'shield') p[c.act]++;
      if (c.act === 'double') p.double = true;
      if (c.act === 'again') again = true;
      if (c.act === 'fill') game.barrel += 3;
      if (c.drink) game.barrel++;
      if (c.act === 'swap') { const other = game.people[(game.turn + 1) % game.people.length]; [p.at, other.at] = [other.at, p.at]; }
      place();
      show(c.name, c.text, { icon: 9, actions: move || steps ? [] : null });
      if (!move && !steps) return;
      stage = 'move';
      later(() => { if (steps) return go(steps); move(); place(); land(c.act === 'start'); }, 1500);
    }
    function travelTo(i) {
      if (stage !== 'travel' || i === me().at) return;
      ui.cells.forEach((c) => { c.disabled = true; });
      stage = 'move';
      sound.slide(300, 1400);
      me().at = i; place();
      later(() => land(false), 700);
    }
    function finish() {
      if (stage !== 'card') return;
      sound.hush();
      if (again) return ready();
      const rested = [];
      do {
        game.turn = (game.turn + 1) % game.people.length;
        if (!me().skip) break;
        me().skip = false; rested.push(game.turn + 1);
      } while (true);
      ready();
      if (rested.length) ui.panel.prepend(h('p', { class: 'center' }, `${rested.join(', ')}번은 무인도에서 쉬었어요`));
    }
    setup();
    return {
      isAnswer: (list) => (stage === 'roll' ? /굴려|굴리|던져|주사위/ : /다음|뽑|굴려/).test(list[0]),
      command({ has }) {
        if (stage === 'setup') { if (!has('시작')) return false; return begin(); }
        if (stage === 'roll' && has('굴려', '굴리', '던져', '주사위')) return roll();
        if (stage === 'card' && has('뽑') && board[me().at].kind === 'key') return ui.panel.querySelector('.yellow')?.click();
        if (stage === 'card' && has('다음', '굴려')) return ui.panel.querySelector('.lime')?.click();
        return false;
      },
      unmount() { halt(); sound.hush(); }
    };
  }
};
