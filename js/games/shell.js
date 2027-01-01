import { h, button, penaltyButton, sound, players, store, keeper } from '../core.js';
import { rand, shuffle, shellRound, shellPlan, shellEnd } from '../logic.js';

const LEVELS = [['normal', '보통'], ['hard', '어려움'], ['hell', '지옥']];
const wait = (ms) => new Promise((done) => { setTimeout(done, ms); });

export default {
  id: 'shell', name: '야바위', desc: '구슬은 어느 잔에?', color: '#62e6b0',
  hint: '“시작”, “다음 판”',
  mount(root) {
    const keep = keeper('shell');
    let level = store.get('shell-hard', 'normal'), round = 1, ball = 0, count = 3, picks = [], stage = '', job = 0, pickedAt = 0;
    const show = (name, ...nodes) => { stage = name; root.replaceChildren(h('h1', {}, '야바위'), ...nodes.filter(Boolean)); window.scrollTo(0, 0); };
    const names = (ids) => ids.map((i) => i + 1 + '번').join(', ');

    /** 뒤집힌 잔들. at[i] 는 i 번째 잔이 놓인 자리 */
    function table(tag = 'div', props = () => ({})) {
      const cups = Array.from({ length: count }, (_, i) => h(tag, { class: 'shell', ...props(i) }, h('img', { src: 'img/glass.png', alt: '', draggable: 'false' })));
      const bead = h('i', { class: 'shell-ball', hidden: true });
      const place = (el, slot) => { el.style.left = (slot + 0.5) * 100 / count + '%'; };
      cups.forEach(place);
      return { cups, bead, place, el: h('div', { class: 'shell-table', style: `--n:${count}` }, bead, cups) };
    }
    /** 잔을 들어 올리거나 내린다 */
    function lift(cup, up, ms = 350) {
      const high = 'translateY(-78%) rotate(-10deg)';
      return cup.firstChild.animate([{ transform: up ? 'none' : high }, { transform: up ? high : 'none' }], { duration: ms, easing: 'ease-out', fill: 'forwards' }).finished.catch(() => {});
    }

    function setup() {
      job++; picks = [];
      ({ cups: count } = shellRound(round, level));
      const start = round === 1;
      const guide = table();
      show('setup',
        h('p', { class: 'muted' }, '폰을 가운데 두고 다 같이 보세요. 섞기가 끝나면 한 명씩 몰래 잔을 골라요. 틀리면 모두 당첨!'),
        h('p', { class: 'turn' }, h('b', {}, `${round}번째 판`), ` · 잔 ${count}개`),
        guide.el,
        start && h('div', { class: 'row' }, LEVELS.map(([id, label]) => h('button', {
          class: 'btn choice' + (id === level ? ' on' : ''), type: 'button', 'aria-pressed': String(id === level),
          onclick: () => { level = id; store.set('shell-hard', id); setup(); }
        }, label))),
        button(start ? '시작!' : `${round}번째 판 시작!`, play, 'lime tall'),
        !start && button('처음부터 다시', restart, 'dark'));
    }
    function restart() { keep.clear(); round = 1; setup(); }

    async function play() {
      const mine = ++job, shape = shellRound(round, level), { cups: n, ms } = shape;
      sound.unlock();
      count = n; picks = [];
      keep.save({ stage: 'setup', level, round }); // 섞는 중에 나가면 이번 판을 처음부터 다시 한다
      const first = rand(0, n - 1), plan = shellPlan(shape, first), t = table(), at = t.cups.map((_, i) => i);
      const info = h('p', { class: 'turn', role: 'status' }, '구슬을 잘 보세요!');
      show('play', h('p', { class: 'muted center' }, `${round}번째 판`), info, t.el);
      const off = () => mine !== job;
      t.place(t.bead, first);
      await wait(500); if (off()) return;
      t.bead.hidden = false;
      sound.slide(400, 800, 0.25);
      await lift(t.cups[first], true);
      await wait(1100); if (off()) return;
      await lift(t.cups[first], false); if (off()) return;
      t.bead.hidden = true;
      sound.beep(300, 0, 0.08, 'triangle');
      await wait(450); if (off()) return;
      info.textContent = '섞는 중…';
      for (const { moves, fake } of plan) {
        sound.beep(260 + rand(0, 160), 0, 0.05, 'triangle');
        const wide = t.el.clientWidth / n, cups = moves.map(([from]) => t.cups[at.indexOf(from)]);
        // 엇갈릴 때 하나는 앞으로, 하나는 뒤로 지나간다
        await Promise.all(moves.map(([from, to], i) => {
          const cup = cups[i], front = i % 2 === 0, dx = (to - from) * wide, part = fake ? 0.4 : 0.5;
          cup.style.zIndex = front ? 2 : 0;
          return cup.animate([{ transform: 'translateX(-50%)' },
            { transform: `translateX(calc(-50% + ${dx * part}px)) translateY(${front ? 16 : -16}%) scale(${front ? 1.12 : 0.88})` },
            { transform: `translateX(calc(-50% + ${fake ? 0 : dx}px))` }], { duration: ms, easing: 'ease-in-out' }).finished.catch(() => {});
        }));
        if (off()) return;
        if (!fake) moves.forEach(([, to], i) => { at[t.cups.indexOf(cups[i])] = to; t.place(cups[i], to); });
      }
      ball = shellEnd(first, plan);
      sound.beep(880, 0, 0.12); sound.beep(1175, 0.12, 0.2);
      navigator.vibrate?.(60);
      info.textContent = '끝! 어디 있는지 봤나요?';
      save();
      await wait(1000); if (off()) return;
      pass();
    }
    const save = () => keep.save({ stage: 'pick', level, round, ball, count, picks });

    /** 앞사람이 고른 잔이 안 보이게 한 번 가린다 */
    function pass() {
      const turn = picks.length;
      show('pass', h('button', { class: 'cover', type: 'button', onclick: () => { if (Date.now() - pickedAt > 500) choose(); } },
        h('span', { class: 'cover-no' }, `${turn + 1}번`),
        h('span', { class: 'muted' }, `전체 ${players()}명 중 ${turn + 1}번째`),
        h('span', {}, `${turn + 1}번만 보고, 화면을 눌러 고르기`)),
      turn > 0 && button(`${turn}번이 잘못 골랐으면 다시 고르기`, () => { picks.pop(); save(); choose(); }, 'dark'));
    }
    function choose() {
      const mine = ++job, turn = picks.length;
      let done = false;
      const t = table('button', (i) => ({ type: 'button', 'aria-label': `왼쪽에서 ${i + 1}번째 잔`, onclick: () => take(i) }));
      show('choose', h('p', { class: 'turn', role: 'status' }, h('b', {}, `${turn + 1}번`), ', 구슬이 든 잔을 누르세요'), t.el,
        h('p', { class: 'muted center' }, '고르면 화면이 바로 가려져요.'));
      async function take(i) {
        if (done) return;
        done = true;
        t.cups[i].classList.add('on');
        sound.beep(700, 0, 0.08, 'triangle'); // 어느 잔이든 같은 소리
        navigator.vibrate?.(20);
        picks.push(i); save();
        await wait(350);
        if (mine !== job) return;
        pickedAt = Date.now();
        if (picks.length < players()) pass(); else show('open', h('p', { class: 'turn push' }, '모두 골랐어요!'), h('p', { class: 'muted center' }, '폰을 가운데 두고 다 같이 보세요.'), button('잔 열기', reveal, 'lime tall'));
      }
    }
    async function reveal() {
      if (Date.now() - pickedAt < 500) return;
      const mine = ++job, off = () => mine !== job, t = table();
      const losers = picks.flatMap((p, i) => (p === ball ? [] : [i]));
      const people = Array.from({ length: count }, (_, slot) => h('div', {}, picks.flatMap((p, i) => (p === slot ? [h('span', {}, i + 1 + '번')] : []))));
      const info = h('div', { class: 'turn', role: 'status' }, '두구두구…');
      const foot = h('div', { class: 'panel' });
      show('reveal', info, t.el, h('div', { class: 'shell-people', style: `--n:${count}` }, people), foot);
      t.place(t.bead, ball);
      t.bead.hidden = true;
      // 빈 잔부터 하나씩 열고 구슬이 든 잔을 마지막에 연다
      const empty = shuffle(Array.from({ length: count }, (_, i) => i).filter((i) => i !== ball));
      for (const slot of [...empty, ball]) {
        [0, 0.2, 0.4].forEach((d) => sound.beep(420, d, 0.07, 'triangle'));
        await wait(750); if (off()) return;
        if (slot === ball) t.bead.hidden = false;
        await lift(t.cups[slot], true, 220); if (off()) return;
        people[slot].className = slot === ball ? 'good' : 'bad';
        if (slot === ball) sound.beep(1320, 0, 0.3); else if (picks.includes(slot)) sound.beep(200, 0, 0.25, 'square');
      }
      if (losers.length) { sound.buzz(); info.replaceChildren(h('span', { class: 'result-line red-text' + (losers.length > 2 ? ' many' : '') }, losers.length === picks.length ? '전원 당첨!' : `${names(losers)} 당첨!`)); }
      else info.replaceChildren(h('span', { class: 'result-line accent' }, '전원 정답!'), h('p', { class: 'muted' }, '아무도 안 마셔요. 다음 판은 더 어려워요.'));
      stage = 'over'; round++;
      keep.save({ stage: 'setup', level, round });
      foot.append(...[losers.length && penaltyButton(), button(`다음 판 (더 빠르게${shellRound(round, level).cups > count ? ', 잔 5개' : ''})`, play, 'lime'), button('처음부터 다시', restart, 'dark')].filter(Boolean));
    }

    const old = keep.load();
    if (old) { round = old.round; if (LEVELS.some(([id]) => id === old.level)) level = old.level; }
    if (old?.stage === 'pick') {
      ({ ball, count, picks } = old);
      if (picks.length < players()) pass(); else show('open', h('p', { class: 'turn push' }, '모두 골랐어요!'), button('잔 열기', reveal, 'lime tall'));
      root.append(button('이 판 그만두고 처음부터', restart, 'dark'));
    } else setup();
    return {
      command({ has }) {
        if (stage === 'setup' && has('시작')) play();
        else if (stage === 'over') { if (has('다음', '한판')) play(); else if (has('처음부터')) restart(); }
      },
      unmount() { job++; }
    };
  }
};
