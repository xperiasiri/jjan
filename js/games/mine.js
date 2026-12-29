import { h, art, button, penaltyButton, stepper, sound, players, store, keeper } from '../core.js';
import { shuffle, mineWords, mineTokens } from '../logic.js';

const COLORS = ['#ff6b6b', '#6fd6ff', '#d4ff3f', '#c6a6ff', '#ffc94d', '#7ee0a1', '#ff9ad5', '#ff9a5c', '#8fb4ff', '#f2f0ff', '#5fe0d0', '#e0b98a'];

export default {
  id: 'mine', name: '지뢰 밟기', desc: '더 갈까, 넘길까?', color: '#c6a6ff',
  hint: '“전진”, “통과”라고 말하세요',
  mount(root) {
    let each = store.get('mine-each', 3), mines = store.get('mine-count', 1);
    const keep = keeper('mine');
    let walked = []; // 타일마다 밟은 사람
    let stage = 'setup', left = [], turn = 0, moved = 0, at = 0, bad = new Set(), found = 0, hits = [], queue = [], timers = [], ui = {};
    const halt = () => { timers.forEach(clearTimeout); timers = []; };
    const later = (f, ms) => timers.push(setTimeout(f, ms));
    /** moveOn: 돌아왔을 때 다음 사람부터 */
    const save = (moveOn) => keep.save({ each, mines, left, turn, moved, at, bad: [...bad], found, hits, walked, moveOn });
    const others = () => left.some((n, i) => n && i !== turn);

    function setup() {
      halt(); stage = 'setup'; keep.clear();
      const size = h('p', { class: 'muted center' });
      const count = () => { size.textContent = `${players()}명 × ${each}칸 = 타일 ${players() * each}개, 당첨은 ${mines}번 나와요`; };
      count();
      root.replaceChildren(h('h1', {}, '지뢰 밟기'), art('mine', 140),
        h('p', { class: 'muted center' }, '차례마다 “전진”을 한 번 이상 하고, 더 갈지 “통과”할지 정하세요. 내 칸을 다 밟으면 올 클리어!'),
        h('p', { class: 'muted center' }, '한 사람이 밟을 칸'),
        stepper({ value: each, min: 2, max: 5, unit: '칸', label: '밟을 칸', onchange: (n) => { each = n; store.set('mine-each', n); count(); } }),
        h('p', { class: 'muted center' }, '지뢰 수'),
        stepper({ value: mines, min: 1, max: 5, unit: '개', label: '지뢰', onchange: (n) => { mines = n; store.set('mine-count', n); count(); } }),
        size, button('시작하기', () => begin(), 'green'));
    }
    function begin(old) {
      halt(); sound.unlock();
      if (old) ({ each, mines } = old);
      const total = players() * each;
      queue = [];
      if (old) { ({ left, turn, moved, at, found, hits, walked } = old); bad = new Set(old.bad); }
      else {
        left = Array(players()).fill(each); turn = moved = at = found = 0; hits = []; walked = [];
        bad = new Set(shuffle(Array.from({ length: total }, (_, i) => i)).slice(0, mines));
      }
      const tiles = Array.from({ length: total }, (_, i) => h('div', { class: 'tile' }, h('span', {}, String(i + 1))));
      ui = {
        tiles, turn: h('p', { class: 'turn', role: 'status' }), people: h('div', { class: 'mine-people' }),
        go: button('전진', () => say(['go']), 'lime tall'), pass: button('통과', () => say(['pass']), 'blue tall'),
        end: h('div', { class: 'panel' }, button('처음부터 다시', setup, 'dark'))
      };
      ui.moves = h('div', { class: 'row' }, ui.go, ui.pass);
      root.replaceChildren(h('h1', {}, '지뢰 밟기'), ui.turn, h('div', { class: 'tiles' + (total > 30 ? ' many' : ''), style: `--n:${total > 42 ? 8 : total > 30 ? 7 : total > 20 ? 6 : 5}` }, tiles), ui.people, ui.moves, ui.end);
      walked.forEach((who, i) => {
        tiles[i].style.setProperty('--c', COLORS[who]);
        tiles[i].classList.add(bad.has(i) ? 'mine' : 'safe');
        tiles[i].firstChild.textContent = bad.has(i) ? '' : `${who + 1}번`;
      });
      stage = 'play';
      if (old?.moveOn) hand(); else draw();
    }
    function draw() {
      if (stage === 'play') save();
      ui.turn.replaceChildren('지금 차례: ', h('b', {}, `${turn + 1}번`), moved ? ' · 더 갈까, 통과할까?' : ' · “전진”부터!');
      ui.people.replaceChildren(...left.map((n, i) => h('span', { class: (i === turn ? 'on ' : '') + (n ? '' : 'done'), style: `--c:${COLORS[i]}` }, `${i + 1}번 `, !n ? '클리어' : left.length > 7 ? `${n}칸` : '●'.repeat(each - n) + '○'.repeat(n))));
      ui.tiles.forEach((t, i) => t.classList.toggle('next', i === at));
      ui.go.disabled = stage !== 'play';
      ui.pass.disabled = stage !== 'play' || !moved || !others();
    }
    /** 말이나 버튼으로 들어온 것을 차례대로 처리한다 */
    function say(words) {
      if (!['play', 'step', 'clear'].includes(stage)) return;
      queue.push(...words);
      if (stage === 'play') next();
    }
    function next() {
      const word = queue.shift();
      if (word === 'go') step();
      else if (word === 'pass') { if (moved && others()) hand(); else next(); }
    }
    function step() {
      stage = 'step';
      const tile = ui.tiles[at], mine = bad.has(at);
      left[turn]--; moved++;
      draw();
      tile.classList.add('shake');
      sound.beep(180, 0, 0.08, 'square'); sound.beep(180, 0.2, 0.08, 'square'); sound.beep(180, 0.4, 0.08, 'square');
      later(() => {
        tile.classList.remove('shake', 'next');
        tile.style.setProperty('--c', COLORS[turn]);
        at++; walked.push(turn);
        if (mine) return boom(tile);
        tile.classList.add('safe');
        tile.firstChild.textContent = `${turn + 1}번`;
        sound.beep(780, 0, 0.12, 'triangle');
        navigator.vibrate?.(25);
        stage = 'play';
        if (left[turn]) { draw(); return next(); }
        clear();
      }, 620);
    }
    /** 내 칸을 다 밟았다 */
    function clear() {
      stage = 'clear'; queue = [];
      save(true);
      draw();
      ui.turn.replaceChildren(h('b', {}, `${turn + 1}번 올 클리어!`));
      sound.beep(880, 0.05, 0.1, 'triangle'); sound.beep(1320, 0.15, 0.2, 'triangle');
      later(hand, 1100);
    }
    function hand() {
      moved = 0;
      do turn = (turn + 1) % left.length; while (!left[turn]);
      stage = 'play';
      sound.beep(620, 0, 0.08, 'triangle');
      draw();
      next(); // 앞사람이 끝내는 사이에 벌써 말한 것
    }
    function boom(tile) {
      stage = 'boom'; queue = [];
      found++; hits.push(turn + 1);
      tile.classList.add('mine'); tile.firstChild.textContent = '';
      const blast = h('div', { class: 'blast' }, h('img', { src: 'img/mineboom.jpg', alt: '' }));
      root.append(blast);
      later(() => blast.remove(), 1500);
      tile.parentElement.classList.add('quake');
      sound.puff(0.5); sound.clap(); sound.buzz();
      navigator.vibrate?.([400, 80, 300]);
      draw();
      ui.turn.replaceChildren(h('span', { class: 'result-line red-text' }, `펑! ${turn + 1}번 당첨!`));
      ui.moves.hidden = true;
      const rest = mines - found;
      if (rest) save(true); else keep.clear();
      if (rest) {
        ui.end.replaceChildren(h('p', { class: 'muted center' }, `남은 지뢰 ${rest}개`), penaltyButton(), button('이어서 하기', () => {
          ui.moves.hidden = false;
          tile.parentElement.classList.remove('quake');
          ui.end.replaceChildren(button('처음부터 다시', setup, 'dark'));
          hand();
        }, 'green'), button('처음부터 다시', setup, 'dark'));
      } else {
        ui.tiles.slice(at).forEach((t) => t.classList.add('free'));
        ui.end.replaceChildren(mines > 1 ? h('p', { class: 'muted center' }, `지뢰를 밟은 사람: ${hits.map((n) => n + '번').join(', ')}`) : '', penaltyButton(), button('한 판 더', () => begin(), 'green'), button('설정 바꾸기', setup, 'dark'));
      }
    }
    const old = keep.load();
    if (old) begin(old); else setup();
    return {
      isAnswer: (list) => ['play', 'step', 'clear'].includes(stage) && mineWords(list).length > 0,
      /** 같은 말을 연달아 하는 게임이라 낱말 수로 센다 */
      tokens: mineTokens,
      command({ list }) {
        const words = mineWords(list);
        if (!words.length) return false;
        say(words);
      },
      unmount: halt
    };
  }
};
