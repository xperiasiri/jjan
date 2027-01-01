import { h, button, penaltyButton, sound, players, keeper } from '../core.js';
import { rand, WIRE_COLORS, makeWires, wireWheel } from '../logic.js';

const wait = (ms) => new Promise((done) => { setTimeout(done, ms); });

export default {
  id: 'wire', name: '전선 자르기', desc: '룰렛이 뽑은 색을 잘라라!', color: '#ffb04f', alias: ['전선'],
  hint: '“돌려”, 전선을 고르고 “잘라”. 끝나면 “다시”',
  mount(root) {
    const keep = keeper('wire');
    // color: 룰렛이 뽑은 색. 아직 안 돌렸으면 -1
    let game, chosen = -1, stage = 'spin', job = 0, angle = 0;
    const info = h('div', { class: 'wire-info', role: 'status' });
    const wheel = h('div', { class: 'wire-wheel' });
    const bomb = h('div', { class: 'wire-bomb' });
    const go = button('', act, 'lime'), penalty = penaltyButton(true), again = button('새 폭탄으로 다시', reset, 'dark');

    const save = () => keep.save(game);
    const swatch = (color) => h('em', { style: `background:${WIRE_COLORS[color][1]}` }, `${WIRE_COLORS[color][0]} 선`);
    function say(title, ...lines) { info.replaceChildren(h('b', {}, title), ...lines); }
    function draw() {
      // 칸 크기가 곧 확률이다. 다 잘린 색은 빠지고 통과 칸이 생긴다
      let end = 0;
      const slots = wireWheel(game).map(({ color, share }) => { const from = end; end += share * 360; return { color, from, to: end }; });
      const paint = ({ color }) => (color < 0 ? '#5d5788' : WIRE_COLORS[color][1]);
      wheel.style.background = slots.length > 1 ? `conic-gradient(${slots.map((s) => `${paint(s)} ${s.from}deg ${s.to}deg`).join(',')})` : paint(slots[0]);
      wheel.replaceChildren(...slots.map(({ color, from, to }) => h('span', { class: color < 0 ? 'gone' : '', style: `transform:translate(-50%,-50%) rotate(${(from + to) / 2}deg) translateY(-38px)${to - from < 36 ? ' rotate(90deg)' : ''}` }, color < 0 ? '통과' : WIRE_COLORS[color][0])));
      const size = game.wires.length > 18 ? 8 : game.wires.length / 2, picking = stage === 'pick';
      const wire = (color, i) => {
        const gone = game.cut.includes(i), fits = color === game.color;
        return h('button', {
          type: 'button', class: 'wire' + (gone ? ' cut' : '') + (i === chosen ? ' on' : '') + (picking && !fits && !gone ? ' off' : '') + (stage === 'over' && i === game.bomb ? ' boom' : ''),
          disabled: gone || !picking || !fits, 'aria-label': `${i + 1}번 ${WIRE_COLORS[color][0]} 선`, style: `--c:${WIRE_COLORS[color][1]}`, onclick: () => choose(i)
        }, h('i'), h('i'), h('b', {}, i + 1));
      };
      const rows = Array.from({ length: game.wires.length / size }, (_, r) => r * size);
      bomb.classList.toggle('tall', rows.length > 2);
      bomb.replaceChildren(...rows.map((from) => h('div', { class: 'wire-row', style: `--n:${size}` }, game.wires.slice(from, from + size).map((c, k) => wire(c, from + k)))));
      go.className = 'btn ' + (picking ? 'red' : 'lime');
      go.disabled = stage !== 'spin' && !(picking && chosen >= 0);
      go.textContent = picking ? (chosen < 0 ? '자를 선을 고르세요' : `${chosen + 1}번 선 자르기!`) : '룰렛 돌리기!';
    }
    function label(note = '') {
      const line = stage === 'pick' ? h('span', {}, swatch(game.color), ' 자르기!') : h('span', {}, '룰렛을 돌리세요');
      say(`${game.turn + 1}번 차례`, line, h('small', {}, note));
    }
    function begin() {
      job++; chosen = -1; stage = game.color >= 0 ? 'pick' : 'spin';
      penalty.hidden = true; go.hidden = false;
      draw(); label();
    }
    function reset() {
      game = { ...makeWires(players()), cut: [], color: -1, turn: rand(0, players() - 1) };
      save(); begin();
    }
    function act() { if (stage === 'spin') spin(); else snip(); }
    function choose(i) {
      if (stage !== 'pick') return;
      sound.unlock(); sound.beep(900, 0, 0.05, 'triangle');
      chosen = i; draw();
    }
    async function spin() {
      if (stage !== 'spin') return;
      const mine = ++job, who = game.turn, list = wireWheel(game), pass = Math.random() < (list.find((s) => s.color < 0)?.share || 0);
      const live = list.filter((s) => s.color >= 0), slot = pass ? list.length - 1 : rand(0, live.length - 1), color = list[slot].color;
      stage = 'turning'; sound.unlock(); sound.hush();
      // 도는 중에 나갔다 와도 나온 결과는 그대로다
      if (pass) game.turn = (who + 1) % players(); else game.color = color;
      save(); draw();
      say(`${who + 1}번 차례`, h('span', {}, '무슨 색이 나올까…'), h('small'));
      const before = list.slice(0, slot).reduce((sum, s) => sum + s.share, 0);
      const stop = -(before + (0.15 + Math.random() * 0.7) * list[slot].share) * 360;
      angle = Math.ceil((angle - stop) / 360) * 360 + 1080 + stop;
      wheel.style.transform = `rotate(${angle}deg)`;
      for (let n = 0; n < 15; n++) { sound.beep(1100, 0, 0.03, 'square'); navigator.vibrate?.(8); await wait(50 + n * n * 0.9); if (mine !== job) return; }
      await wait(250); if (mine !== job) return;
      if (pass) {
        say(`${who + 1}번 통과!`, h('span', {}, '안 자르고 넘어가요'), h('small'));
        sound.slide(500, 1100, 0.3); sound.say('통과');
        await wait(1500); if (mine !== job) return;
        stage = 'spin'; draw(); label(); return;
      }
      stage = 'pick'; draw(); label(); sound.beep(1320, 0, 0.15); sound.say(`${WIRE_COLORS[color][0]} 선`);
    }
    async function snip() {
      if (stage !== 'pick' || chosen < 0) return;
      const mine = ++job, pick = chosen, who = game.turn, boom = pick === game.bomb;
      stage = 'cut';
      go.disabled = true;
      if (boom) keep.clear(); // 터지는 중에 나갔다 와도 다시 고를 수 없다
      else { game.cut = [...game.cut, pick]; game.color = -1; game.turn = (who + 1) % players(); save(); }
      say(`${who + 1}번 차례`, h('span', {}, `${pick + 1}번 선을 자르는 중…`), h('small'));
      for (const d of [0, 1, 2]) { sound.beep(1000, 0, 0.05, 'square'); navigator.vibrate?.(15); await wait(430 - d * 60); if (mine !== job) return; }
      sound.clap();
      if (boom) {
        stage = 'over'; draw();
        sound.buzz(); sound.slide(300, 40, 1); navigator.vibrate?.([300, 80, 500]);
        const blast = h('div', { class: 'blast' }, h('img', { src: 'img/boom.jpg', alt: '펑!' }));
        root.append(blast); setTimeout(() => blast.remove(), 1500);
        info.replaceChildren(h('span', { class: 'result-line red-text' }, `${who + 1}번 당첨!`));
        go.hidden = true; penalty.hidden = false;
        window.scrollTo(0, 0);
        return;
      }
      sound.beep(880, 0.05, 0.1); sound.beep(1320, 0.15, 0.2);
      chosen = -1; stage = 'spin'; draw();
      label(`휴, ${who + 1}번 살았다! 남은 선 ${game.wires.length - game.cut.length}개`);
    }

    root.append(h('h1', {}, '전선 자르기'),
      h('div', { class: 'wire-top' }, h('div', { class: 'wire-spin' }, wheel, h('i')), info),
      penalty, bomb, go, again,
      h('p', { class: 'muted' }, '룰렛이 뽑은 색 전선 하나를 잘라요. 그중 하나가 폭탄! 색 하나가 다 잘리면 룰렛에 통과 칸이 생겨요.'));
    const old = keep.load();
    if (old?.wires) { game = old; begin(); } else reset();
    return {
      command({ has }) {
        if (has('다시', '한판')) { if (stage === 'over') reset(); } else if (has('돌려', '돌리')) spin(); else if (has('잘라', '자르')) snip();
      },
      unmount() { job++; sound.hush(); }
    };
  }
};
