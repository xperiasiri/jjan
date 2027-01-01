import { h, button, penaltyButton, sound, players, keeper } from '../core.js';
import { rand, iceBoard, iceHold, ICE_NEED, breakIce } from '../logic.js';

const wait = (ms) => new Promise((done) => { setTimeout(done, ms); });
const S = 10; // 육각 한 변

export default {
  id: 'penguin', name: '펭귄 얼음깨기', desc: '펭귄을 빠뜨리면 당첨!', color: '#8fe3ff', alias: ['펭귄', '얼음깨기'],
  hint: '얼음을 고르고 “깨”. 끝나면 “다시”',
  mount(root) {
    const keep = keeper('penguin'), board = iceBoard(players());
    const spots = board.cells.map(([q, r]) => [S * Math.sqrt(3) * (q + r / 2), S * 1.5 * r]);
    const wide = S * Math.sqrt(3) * (board.radius * 2 + 1) + 6, high = S * (3 * board.radius + 2) + 10;
    let alive, turn, chosen = -1, stage = 'pick', job = 0;
    const info = h('div', { class: 'turn', role: 'status' });
    const sea = h('div', { class: 'ice-sea' });
    const go = button('', smash, 'lime'), penalty = penaltyButton(true), again = button('새 얼음판으로 다시', reset, 'dark');

    const corner = (x, y, size) => Array.from({ length: 6 }, (_, k) => { const a = Math.PI / 180 * (60 * k - 30); return `${(x + size * Math.cos(a)).toFixed(2)},${(y + size * Math.sin(a)).toFixed(2)}`; }).join(' ');
    /** 얼음판을 처음부터 그린다. 빛나는 윗면과 어두운 옆면으로 두께를 낸다 */
    function build() {
      const tile = ([x, y], i) => (alive[i] ? `<g class="ice" data-i="${i}"><polygon points="${corner(x, y + 2.2, S * 0.95)}" fill="#2a7fb5"/><polygon class="top" points="${corner(x, y, S * 0.95)}"/>`
        + `<path class="shine" d="M${x - 5} ${y - 3.6}l4.5-2.6"/><path class="crack" d="M${x - 5.5} ${y - 2}l4 2.4 1-3 3 4.6 3.4-1.2M${x - 1} ${y + 0.6}l-1.6 4.6"/></g>` : '');
      // 가장자리를 잡아 주는 틀
      const rim = Array.from({ length: 6 }, (_, k) => { const a = Math.PI / 3 * k, d = S * Math.sqrt(3) * (board.radius + 0.62); return `${(d * Math.cos(a)).toFixed(1)},${(d * Math.sin(a)).toFixed(1)}`; }).join(' ');
      sea.innerHTML = `<svg viewBox="${-wide / 2 - 4} ${-high / 2 - 4} ${wide + 8} ${high + 8}" role="group" aria-label="얼음판"><polygon class="rim" points="${rim}"/>${spots.map(tile).join('')}`
        + `<image class="bird" href="img/penguinbody.png" x="-11" y="-20" width="22" height="22"/></svg>`;
      sea.querySelectorAll('.ice').forEach((g) => { g.onclick = () => choose(+g.dataset.i); });
      mark();
    }
    const tileOf = (i) => sea.querySelector(`[data-i="${i}"]`);
    /** 하나만 더 빠지면 무너질 얼음에 금을 보여 준다 */
    function mark() {
      alive.forEach((on, i) => { if (on) { tileOf(i).classList.toggle('weak', iceHold(board, alive, i) === ICE_NEED); tileOf(i).classList.toggle('on', i === chosen); } });
      sea.querySelector('.bird').classList.toggle('scared', alive[board.home] && iceHold(board, alive, board.home) <= ICE_NEED);
    }
    function label() {
      info.replaceChildren(h('b', {}, `${turn + 1}번`), ' 차례! 깰 얼음을 고르세요');
      go.disabled = chosen < 0; go.textContent = chosen < 0 ? '얼음을 먼저 고르세요' : '깨기!';
    }
    function reset() {
      job++; keep.clear();
      alive = board.cells.map(() => true); turn = rand(0, players() - 1);
      begin();
    }
    function begin() {
      chosen = -1; stage = 'pick';
      penalty.hidden = true; go.hidden = false; sea.classList.remove('sunk');
      build(); label();
    }
    function choose(i) {
      if (stage !== 'pick' || !alive[i]) return;
      sound.unlock();
      if (i === board.home) { info.textContent = '펭귄이 선 얼음은 바로 깰 수 없어요'; return; }
      chosen = i; mark(); label();
      sound.beep(900, 0, 0.05, 'triangle');
    }
    async function smash() {
      if (stage !== 'pick' || chosen < 0) return;
      const mine = ++job, { alive: after, waves } = breakIce(board, alive, chosen), who = turn, sunk = !after[board.home];
      stage = 'break'; go.disabled = true; chosen = -1;
      alive = after; turn = (turn + 1) % players();
      if (sunk) keep.clear(); else keep.save({ alive, turn }); // 무너지는 중에 나가도 결과는 그대로다
      const falls = waves.flat().length;
      for (const [n, wave] of waves.entries()) {
        if (n) { wave.forEach((i) => tileOf(i).classList.add('shaking')); sound.beep(180, 0, 0.25, 'sawtooth'); await wait(480); if (mine !== job) return; }
        wave.forEach((i) => tileOf(i).classList.add('gone'));
        sound.clap(); sound.beep(n ? 1500 : 2100, 0, 0.08, 'triangle'); sound.slide(700, 160, 0.3);
        navigator.vibrate?.(n ? 60 : 25);
        if (wave.includes(board.home)) { sea.classList.add('sunk'); sound.slide(900, 90, 0.9); }
        await wait(420); if (mine !== job) return;
      }
      if (sunk) {
        stage = 'over';
        info.replaceChildren(h('span', { class: 'result-line red-text' }, `${who + 1}번 당첨!`), h('p', { class: 'muted' }, '펭귄이 물에 빠졌어요!'));
        sound.buzz(); navigator.vibrate?.([120, 60, 300]);
        go.hidden = true; penalty.hidden = false;
        window.scrollTo(0, 0);
        return;
      }
      stage = 'pick'; mark(); label();
      if (falls > 1) info.prepend(h('small', { class: 'ice-note' }, `와르르! ${falls}개가 떨어졌어요`));
    }

    root.append(h('h1', {}, '펭귄 얼음깨기'),
      h('p', { class: 'muted' }, '얼음은 옆 얼음 3개가 받쳐야 버텨요. 금이 간 얼음은 하나만 더 빠지면 무너져요!'),
      info, penalty, sea, go, again);
    const old = keep.load();
    if (old && old.alive.length === board.cells.length) { ({ alive, turn } = old); begin(); } else reset();
    return {
      command({ has }) {
        if (has('다시', '한판')) { if (stage === 'over') reset(); } else if (has('깨', '부숴')) smash();
      },
      unmount() { job++; }
    };
  }
};
