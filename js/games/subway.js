import { h, art, button, penaltyButton, sound, players, store, keeper } from '../core.js';
import { pick, findStation, stationRun, nearStation, normStation, CATEGORIES, isChecked, toggleCategory, linesIn, textOn } from '../logic.js';
import { LINES } from '../lines.js';
import { AREAS, LEVELS, CONDITIONS, questions, stationsFor } from '../conditions.js';

const EVERY = [...new Set(LINES.flatMap((l) => l.list))];

export default {
  id: 'subway', name: '지하철 게임', desc: '호선이나 조건 뽑고 역 대기', color: '#7ee0a1',
  alias: ['조건지하철'],
  hint: '“시작”, 역 이름, “다른 호선”, “다른 조건”',
  mount(root, voice) {
    let groups = store.get('subway-groups', ['서울']);
    // mode: line(한 호선의 역) 또는 if(조건에 맞는 역)
    let mode = store.get('subway-mode', 'line'), areas = store.get('subway-areas', ['seoul']), level = store.get('subway-level', 'mix'), lastIf = '';
    const keep = keeper('subway');
    let line = null, turn = 1, used = [], wrong = null, judgeEl = null, shownAt = 0;

    function toggle(category) {
      groups = toggleCategory(groups, category);
      store.set('subway-groups', groups);
      setup();
    }
    const choices = (list, now, set) => h('div', { class: 'row' }, list.map(([value, label, note]) => h('button', {
      class: 'btn choice' + (value === now ? ' on' : ''), type: 'button', 'aria-pressed': String(value === now), onclick: () => { set(value); setup(); }
    }, label, note && h('small', {}, note))));
    const top = () => [h('h1', {}, '지하철 게임'), art('subway', 140), choices([['line', '한 호선', '그 호선의 역 대기'], ['if', '조건 지하철', '조건에 맞는 역 대기']], mode, (v) => { mode = v; store.set('subway-mode', v); })];
    function toggleArea(id) {
      areas = areas.includes(id) ? areas.filter((a) => a !== id) : [...areas, id];
      store.set('subway-areas', areas);
      setup();
    }
    function setupIf() {
      const pool = questions(areas, level, players());
      const go = button(pool.length ? `시작! (문제 ${pool.length}가지)` : areas.length ? '맞는 역이 너무 적어요. 지역을 더 골라 주세요' : '하나 이상 체크해 주세요', draw, 'green');
      go.disabled = !pool.length;
      root.replaceChildren(...top(),
        h('p', { class: 'muted center' }, '“세 글자 역”, “환승역” 같은 조건이 나오면, 노선에 상관없이 맞는 역을 돌아가며 대세요.'),
        h('div', { class: 'checks' }, AREAS.map((a) => h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: areas.includes(a.id), onchange: () => toggleArea(a.id) }), h('span', {}, a.name)))),
        choices(LEVELS, level, (v) => { level = v; store.set('subway-level', v); }), go);
    }
    function setup() {
      line = null; keep.clear();
      if (mode === 'if') return setupIf();
      const boxes = CATEGORIES.map((c) => h('label', { class: 'check' },
        h('input', { type: 'checkbox', checked: isChecked(groups, c), onchange: () => toggle(c) }),
        h('span', {}, c.name)));
      const count = linesIn(LINES, groups).length;
      const go = button(count ? `시작! (${count}개 노선)` : '하나 이상 체크해 주세요', draw, 'green');
      go.disabled = !count;
      root.replaceChildren(...top(), h('div', { class: 'checks' }, boxes), go);
    }
    const asLine = (q) => ({ name: q.name, note: q.note, color: '#ffc94d', list: q.list, id: q.id });
    function draw() {
      let pool = mode === 'if' ? questions(areas, level, players()) : linesIn(LINES, groups);
      if (!pool.length) return;
      sound.unlock();
      if (mode === 'if') {
        if (pool.length > 1) pool = pool.filter((q) => q.id !== lastIf); // 같은 조건이 연달아 나오지 않게
        line = asLine(pick(pool)); lastIf = line.id;
      } else line = pick(pool);
       turn = 1; used = []; wrong = null;
      play('1번부터 시작!');
    }
    function play(message) {
      shownAt = Date.now();
      keep.save({ name: line.name, group: line.group, id: line.id, areas, turn, used });
      judgeEl = h('div', { class: 'judge' + (message.startsWith('삐') ? ' bad' : ''), role: 'status' }, message);
      const input = h('input', { class: 'text', 'aria-label': '역 이름 직접 입력', placeholder: '역 이름 직접 입력' });
      const submit = (e) => { e.preventDefault(); sound.unlock(); if (input.value.trim()) judge([input.value]); };
      root.replaceChildren(...[
        h('div', { class: 'line-name' + (line.id ? ' long' : ''), style: `background:${line.color};color:${textOn(line.color)}` }, line.name),
        line.id && h('p', { class: 'muted center' }, [line.note, `${AREAS.filter((a) => areas.includes(a.id)).map((a) => a.name).join('·')}에 모두 ${line.list.length}개`].filter(Boolean).join(' · ')),
        h('p', { class: 'turn' }, '지금 차례: ', h('b', {}, turn + '번')),
        judgeEl,
        h('form', { class: 'row', onsubmit: submit }, input, h('button', { class: 'btn lime small', type: 'submit' }, '판정')),
        button('못 들었어요 · 통과', skip, 'green'),
        message.startsWith('삐') && penaltyButton(),
        wrong && button('잘못 알아들었어요 · 맞음 처리', () => accept(wrong), 'dark'),
        h('p', { class: 'muted used' }, '나온 역: ' + (used.join(', ') || '아직 없음')),
        button(line.id ? '다른 조건 뽑기' : '다른 호선 뽑기', draw, 'dark'),
        button(line.id ? '지역·난이도 다시 고르기' : '카테고리 다시 고르기', setup, 'dark')
      ].filter(Boolean));
    }
    /** names: 여러 사람이 빠르게 이어서 말했으면 여러 개 */
    function accept(...names) {
      used = [...used, ...names]; wrong = null;
      turn = (turn - 1 + names.length) % players() + 1;
      sound.beep(880, 0, 0.15); sound.beep(1320, 0.12, 0.2);
      const all = line.list.every((n) => used.includes(n));
      play((all ? '와, 전부 다 말했어요! ' : '정답! ') + names.join(', '));
    }
    /** 앱이 답을 못 들었을 때 친구들이 눌러 다음 사람으로 넘긴다 */
    function skip() {
      if (Date.now() - shownAt < 400) return; // 두 번 눌려서 한 명을 건너뛰지 않게
      sound.unlock();
      voice?.mark?.(); // 뒤늦게 들린 앞사람 말이 다음 사람 답이 되지 않게
      wrong = null; turn = turn % players() + 1;
      sound.beep(880, 0, 0.15);
      play('통과! 다음 사람');
    }
    function judge(heard) {
      const found = findStation(line.list, heard);
      if (found && !used.includes(found)) return accept(found);
      const said = heard[0].trim();
      wrong = found ? null : said;
      sound.buzz();
      play('삐~! ' + (found ? `${found} · 이미 나온 역` : `${said} · ${line.id ? '조건에 안 맞는 역' : '이 호선에 없는 역'}`));
    }
    const old = keep.load();
    if (old?.id) {
      const q = CONDITIONS.find((c) => c.id === old.id);
      if (q) { areas = old.areas; mode = 'if'; lastIf = q.id; line = asLine({ ...q, list: stationsFor(q, areas) }); }
    } else if (old) { line = LINES.find((l) => l.name === old.name && l.group === old.group); mode = 'line'; }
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
          if (has('조건')) { mode = 'if'; store.set('subway-mode', mode); return setup(); }
          if (mode === 'if') return;
          const c = CATEGORIES.find((x) => text.includes(x.name.split(' ')[0]));
          if (c) toggle(c);
          return;
        }
        if (has('다른호선', '다음호선', '호선뽑', '다른조건', '다음조건', '조건뽑')) return draw();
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
