import { h, art, button, penaltyButton, sound, players, store, keeper } from '../core.js';
import { pick, findStation, stationRun, nearStation, normStation, CATEGORIES, isChecked, toggleCategory, linesIn, textOn } from '../logic.js';
import { LINES } from '../lines.js';

const EVERY = [...new Set(LINES.flatMap((l) => l.list))];

export default {
  id: 'subway', name: '지하철 게임', desc: '호선 뽑고 역 이름 대기', color: '#7ee0a1',
  hint: '“부산”처럼 말해 체크, “시작”, 역 이름, “다른 호선”',
  mount(root) {
    let groups = store.get('subway-groups', ['서울']);
    const keep = keeper('subway');
    let line = null, turn = 1, used = [], wrong = null, judgeEl = null;

    function toggle(category) {
      groups = toggleCategory(groups, category);
      store.set('subway-groups', groups);
      setup();
    }
    function setup() {
      line = null; keep.clear();
      const boxes = CATEGORIES.map((c) => h('label', { class: 'check' },
        h('input', { type: 'checkbox', checked: isChecked(groups, c), onchange: () => toggle(c) }),
        h('span', {}, c.name)));
      const count = linesIn(LINES, groups).length;
      const go = button(count ? `시작! (${count}개 노선)` : '하나 이상 체크해 주세요', draw, 'green');
      go.disabled = !count;
      root.replaceChildren(h('h1', {}, '지하철 게임'), art('subway', 140), h('div', { class: 'checks' }, boxes), go);
    }
    function draw() {
      const pool = linesIn(LINES, groups);
      if (!pool.length) return;
      sound.unlock();
      line = pick(pool); turn = 1; used = []; wrong = null;
      play('1번부터 시작!');
    }
    function play(message) {
      keep.save({ name: line.name, group: line.group, turn, used });
      judgeEl = h('div', { class: 'judge' + (message.startsWith('삐') ? ' bad' : ''), role: 'status' }, message);
      const input = h('input', { class: 'text', 'aria-label': '역 이름 직접 입력', placeholder: '역 이름 직접 입력' });
      const submit = (e) => { e.preventDefault(); sound.unlock(); if (input.value.trim()) judge([input.value]); };
      root.replaceChildren(...[
        h('div', { class: 'line-name', style: `background:${line.color};color:${textOn(line.color)}` }, line.name),
        h('p', { class: 'turn' }, '지금 차례: ', h('b', {}, turn + '번')),
        judgeEl,
        h('form', { class: 'row', onsubmit: submit }, input, h('button', { class: 'btn lime small', type: 'submit' }, '판정')),
        message.startsWith('삐') && penaltyButton(),
        wrong && button('잘못 알아들었어요 · 맞음 처리', () => accept(wrong), 'dark'),
        h('p', { class: 'muted used' }, '나온 역: ' + (used.join(', ') || '아직 없음')),
        button('다른 호선 뽑기', draw, 'dark'),
        button('카테고리 다시 고르기', setup, 'dark')
      ].filter(Boolean));
    }
    /** names: 여러 사람이 빠르게 이어서 말했으면 여러 개 */
    function accept(...names) {
      used = [...used, ...names]; wrong = null;
      turn = (turn - 1 + names.length) % players() + 1;
      sound.beep(880, 0, 0.15); sound.beep(1320, 0.12, 0.2);
      play('정답! ' + names.join(', '));
    }
    function judge(heard) {
      const found = findStation(line.list, heard);
      if (found && !used.includes(found)) return accept(found);
      const said = heard[0].trim();
      wrong = found ? null : said;
      sound.buzz();
      play('삐~! ' + (found ? `${found} · 이미 나온 역` : `${said} · 이 호선에 없는 역`));
    }
    const old = keep.load();
    line = old && LINES.find((l) => l.name === old.name && l.group === old.group);
    if (line) { ({ turn, used } = old); play('이어서 해요!'); } else setup();
    return {
      isAnswer(list) {
        const run = line ? stationRun(line.list, list.slice(0, 1)) : [], end = run[run.length - 1];
        if (!end || used.includes(end)) return false;
        // "강남" 뒤에 "구청" 이 더 올 수 있을 때만 조금 기다린다
        return line.list.some((n) => n !== end && normStation(n).startsWith(normStation(end))) ? 400 : 150;
      },
      command({ has, list, text, said }) {
        if (!line) {
          if (has('시작', '뽑')) return draw();
          const c = CATEGORIES.find((x) => text.includes(x.name.split(' ')[0]));
          if (c) toggle(c);
          return;
        }
        if (has('다른호선', '다음호선', '호선뽑')) return draw();
        // 잡담을 오답으로 처리하지 않도록 짧은 말만 판정한다
        const found = findStation(line.list, [...list, ...list.flatMap((t) => t.split(' ').slice(-1))]);
        const run = stationRun(line.list, list), fresh = run.filter((n, i) => !used.includes(n) && run.indexOf(n) === i);
        if (fresh.length > 1) return accept(...fresh);
        if (found && !used.includes(found)) return accept(found);
        if (fresh.length) return accept(fresh[0]);
        const near = !found && nearStation(line.list, list, EVERY);
        if (near && !used.includes(near)) return accept(near);
        if (text.length <= 12 && said.split(' ').length <= 2) judge(list);
        return false;
      }
    };
  }
};
