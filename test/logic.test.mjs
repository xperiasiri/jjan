import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { numbersIn, nearNumber, stationRun, nearStation, initialsRun, toNumber, numberIn, whoSlots, penaltySlots, spinPlan, findStation, seats, seatName, spinTo, shares, pickShare, CATEGORIES, isChecked, toggleCategory, linesIn, headCount, runRace, initials, hearInitials, freshSpeech, balloonRange, farthest, judgeQuiz, saysAnswer, mineWords, mineTokens, judgeColor, nearColor, shuffle, CURL, launchSpeed, flickSpeed, restCaps, curlLosers, shellRound, shellPlan, shellEnd, traitorLosers, aloneLosers, WIRE_COLORS, makeWires, wiresOf, wireWheel, dropSlots, dropPins, dropBall, DROP, readNo } from '../js/logic.js';
import { LINES } from '../js/lines.js';
import { AREAS, CONDITIONS, questions, stationsFor } from '../js/conditions.js';
import { TWO, THREE } from '../js/initials.js';

test('말한 숫자 읽기', () => {
  assert.deepEqual(['57', '오십칠', '백', '십', '칠 번', '아 뭐야'].map(toNumber), [57, 57, 100, 10, 7, null]);
});

test('다른 말이 섞인 숫자 읽기', () => {
  const cases = { '음 오십칠이요': 57, '57 할게': 57, '쉰일곱': 57, '스물 셋': 23, '오십칠 사십이': 42, '사십 이': 42, '나 30번': 30, '아 이거 뭐야': null, '업': null, '백': 100 };
  for (const [said, n] of Object.entries(cases)) assert.equal(numberIn(said), n, said);
});

test('룰렛 칸을 쪼개도 확률이 같고, 막판 연출이 결과를 바꾸지 않는다', () => {
  for (let n = 3; n <= 12; n++) for (const odds of [0, 50, 70, 90]) {
    const sum = Array(n).fill(0);
    whoSlots(n, odds).forEach((s) => { sum[s.item] += s.share; });
    shares(n, 0, odds).forEach((p, i) => assert.ok(Math.abs(p - sum[i]) < 1e-9));
  }
  const under = (angle, list) => {
    let left = (((-angle % 360) + 360) % 360) / 360, i = 0;
    while (left >= list[i]) left -= list[i++];
    return i;
  };
  for (const slots of [whoSlots(3, 70), whoSlots(12, 90), whoSlots(12, 0), penaltySlots(2), penaltySlots(8), penaltySlots(12)]) {
    const list = slots.map((s) => s.share), size = list.length;
    slots.forEach((s, i) => assert.notEqual(s.item, slots[(i + 1) % size].item));
    for (let i = 0; i < size; i++) for (const dir of [1, -1]) for (const kind of ['over', 'short', 'plain']) {
      const { edge, end } = spinPlan(Math.random() * 360, i, list, dir, kind);
      assert.equal(under(end, list), i);
      const before = (i + (dir > 0 ? 1 : size - 1)) % size;
      assert.equal(under(edge, list), kind === 'over' ? before : i);
    }
  }
});

test('역 판정', () => {
  const two = LINES.find((l) => l.name === '2호선').list;
  assert.equal(findStation(two, ['강남역']), '강남');
  assert.equal(findStation(two, ['을지로 삼가']), '을지로3가');
  assert.equal(findStation(two, ['부산']), undefined);
});

test('룰렛은 뽑힌 칸이 바늘에 온다', () => {
  let rot = 0;
  for (let i = 0; i < 200; i++) {
    const size = 2 + (i % 7), index = i % size, dir = i % 2 ? 1 : -1;
    rot = spinTo(rot, index, shares(size), dir);
    assert.equal(Math.floor((((-rot % 360) + 360) % 360) / (360 / size)), index);
  }
});

test('룰렛 대상은 인원수에 맞는다', () => {
  assert.deepEqual(seats(5), ['본인', '왼1', '왼2', '오1', '오2']);
  assert.deepEqual(seats(4), ['본인', '왼1', '왼2', '오1']);
  for (let n = 3; n <= 12; n++) {
    assert.equal(new Set(seats(n)).size, n);
    assert.ok(seats(n).every((s) => !seatName(s).includes('undefined')));
  }
  assert.equal(seatName('왼6'), '왼쪽 여섯 번째');
});

test('본인 확률 70%와 바늘 위치가 맞는다', () => {
  for (const size of [2, 7, 12]) {
    const parts = shares(size, 0, 70);
    let rot = 0, self = 0;
    for (let i = 0; i < 20000; i++) {
      const index = pickShare(parts);
      if (index === 0) self++;
      rot = spinTo(rot % 360, index, parts, 1);
      let left = (((-rot % 360) + 360) % 360) / 360, at = 0;
      while (left >= parts[at]) left -= parts[at++];
      assert.equal(at, index);
    }
    assert.ok(Math.abs(self / 20000 - 0.7) < 0.02, String(self));
  }
});

test('지하철 체크 항목', () => {
  const byId = (id) => CATEGORIES.find((c) => c.id === id);
  let groups = ['서울'];
  groups = toggleCategory(groups, byId('capital'));
  assert.ok(isChecked(groups, byId('seoul')) && isChecked(groups, byId('light')));
  assert.equal(linesIn(LINES, groups).length, 24);
  groups = toggleCategory(groups, byId('light'));
  assert.ok(!isChecked(groups, byId('capital')));
  assert.equal(linesIn(LINES, ['부산']).length, 6);
  for (const c of CATEGORIES) assert.ok(linesIn(LINES, c.groups).length > 0, c.name);
});

test('인원 말하기', () => {
  assert.deepEqual(['6명', '여섯 명', '열두 명이야', '열 명', '라이어'].map(headCount), [6, 6, 12, 10, null]);
});

test('술잔 경마는 공평하고 모두 완주한다', () => {
  const lost = Array(6).fill(0);
  for (let i = 0; i < 6000; i++) {
    const { track, times } = runRace(6);
    assert.ok(times.every((t, k) => Number.isFinite(t) && t > 0 && t <= track[k].length));
    lost[times.indexOf(Math.max(...times))]++;
  }
  for (const n of lost) assert.ok(n > 850 && n < 1150, String(lost));
});

test('오프라인 저장 목록의 파일이 모두 있다', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  const files = sw.slice(sw.indexOf('const FILES'), sw.indexOf('];')).match(/'[^']+'/g).map((s) => s.slice(1, -1));
  for (const f of files.filter((x) => x !== './')) assert.ok(existsSync(new URL('../' + f, import.meta.url)), f);
});

test('초성 문제: 한 줄의 단어는 모두 같은 초성이고, 같은 문제가 두 번 없다', () => {
  for (const [list, n] of [[TWO, 2], [THREE, 3]]) {
    for (const words of list) {
      assert.ok(words.length >= 3 && new Set(words).size === words.length, words[0]);
      for (const w of words) { assert.equal(w.length, n, w); assert.equal(initials(w), initials(words[0]), w); }
    }
    assert.equal(new Set(list.map((w) => initials(w[0]))).size, list.length);
  }
});

test('초성 듣고 판정하기', () => {
  const hear = (list, letters = 'ㄱㅅ', used = []) => hearInitials(list, letters, used);
  assert.deepEqual(hear(['가수']), { word: '가수', result: 'ok' });
  assert.deepEqual(hear(['가 수요']), { word: '가수', result: 'ok' });
  assert.deepEqual(hear(['음 간식']), { word: '간식', result: 'ok' });
  assert.deepEqual(hear(['하수', '가수']), { word: '가수', result: 'ok' });
  assert.deepEqual(hear(['가수', '감사'], 'ㄱㅅ', ['가수']), { word: '감사', result: 'ok' });
  assert.deepEqual(hear(['가수'], 'ㄱㅅ', ['가수']), { word: '가수', result: 'used' });
  assert.deepEqual(hear(['나무']), { word: '나무', result: 'wrong' });
  assert.equal(hear(['야 빨리 말해']), null);
  assert.equal(hear(['OK']), null);
  assert.deepEqual(hear(['비 행기'], 'ㅂㅎㄱ'), { word: '비행기', result: 'ok' });
});

test('이어서 한 말만 골라낸다', () => {
  const f = freshSpeech;
  assert.deepEqual(f(['57'], '', false, 0), ['57']);
  assert.deepEqual(f(['57 30'], '57', true, 600), ['30']);
  assert.deepEqual(f(['5730'], '57', true, 600), ['30']);
  assert.deepEqual(f(['오십칠 삼십', '오십칠 삼심'], '오십칠', false, 600), ['삼십', '삼심']);
  assert.deepEqual(f(['20 45'], '20', true, 50), ['45']);
  assert.equal(f(['오십 칠'], '오십', true, 200), null);
  assert.equal(f(['오십칠'], '오십', true, 900), null);
  assert.equal(f(['57'], '57', true, 5000), null);
  assert.equal(f(['57'], '57', false, 500), null);
  assert.deepEqual(f(['30'], '57', false, 100), ['30']);
  assert.equal(f(['97'], '57', true, 500), null);
});

test('풍선이 터지는 범위', () => {
  for (let n = 3; n <= 12; n++) for (const level of ['short', 'normal', 'long']) {
    const [min, max] = balloonRange(n, level);
    assert.ok(min >= 2 && max > min, `${n} ${level}`);
  }
  assert.deepEqual(balloonRange(5, 'normal'), [5, 20]);
});

test('딱 7초: 가장 멀었던 사람', () => {
  assert.deepEqual(farthest([7100, 5000, 8500, 7000], 7000), { order: [3, 0, 2, 1], losers: [1] });
  assert.deepEqual(farthest([6000, 8000, 7000], 7000).losers, [0, 1]);
});

test('정답? 오답! 판정', () => {
  const banana = ['노란색', '노랑', '노란'], dog = [4];
  assert.equal(judgeQuiz(['노란색이요'], banana, true), 'pass');
  assert.equal(judgeQuiz(['음 노랑'], banana, true), 'pass');
  assert.equal(judgeQuiz(['파란색'], banana, true), 'wrong');
  assert.equal(judgeQuiz(['파란색'], banana, false), 'pass');
  assert.equal(judgeQuiz(['노란색'], banana, false), 'truth');
  assert.equal(judgeQuiz(['파란색이요'], banana, false, '파란색'), 'copy');
  assert.equal(judgeQuiz(['음'], banana, false), null);
  assert.equal(judgeQuiz(['몰라'], banana, false), null);
  for (const said of ['4', '네 개', '넷', '네 개요', '사', '4개']) assert.equal(judgeQuiz([said], dog, true), 'pass', said);
  for (const said of ['열네 개', '14', '다섯', '세 개']) assert.equal(judgeQuiz([said], dog, false), 'pass', said);
  assert.ok(!saysAnswer('무지개', ['개']));
  assert.ok(saysAnswer('개요', ['개']));
});
test('문제마다 자기 정답을 알아듣는다', async () => {
  const { QUIZ } = await import('../js/quiz.js');
  assert.equal(new Set(QUIZ.map((q) => q[0])).size, QUIZ.length);
  for (const [question, ...answers] of QUIZ) for (const a of answers) {
    assert.ok(saysAnswer(String(a), answers), question + a);
    if (typeof a === 'string') assert.ok(judgeQuiz([a], answers, false) === 'truth', question + a);
  }
});
test('섞어도 빠지는 것이 없다', () => {
  assert.deepEqual(shuffle([1, 2, 3, 4]).sort(), [1, 2, 3, 4]);
});

test('지뢰 밟기: 말한 순서대로 읽는다', () => {
  assert.deepEqual(mineWords(['전진 전진 통과']), ['go', 'go', 'pass']);
  assert.deepEqual(mineWords(['한 칸 더']), ['go']);
  assert.deepEqual(mineWords(['넘길게요']), ['pass']);
  assert.deepEqual(mineWords(['전지', '전진']), ['go']);
  assert.deepEqual(mineWords(['잠깐만']), []);
});
test('색깔 함정 판정', () => {
  assert.equal(judgeColor(['파란색이요'], '파랑', '빨강', 'word'), 'pass');
  assert.equal(judgeColor(['빨강 아니 파랑'], '파랑', '빨강', 'word'), 'word');
  assert.equal(judgeColor(['노란색'], '파랑', '빨강', 'word'), 'other');
  assert.equal(judgeColor(['흰색'], '하양', '빨강', 'ink'), 'pass');
  assert.equal(judgeColor(['어'], '파랑', '빨강', 'word'), null);
});

test('색 이름이 비슷한 말로 잘못 적혀도 알아듣는다', () => {
  const cases = { 사랑: '파랑', 너랑: '노랑', 초롱: '초록', 한양: '하양', 발강: '빨강', 보라색이요: '보라', 잠깐: '', 뭐지: '', 하나: '' };
  for (const [said, name] of Object.entries(cases)) assert.equal(nearColor(said), name, said);
  assert.equal(judgeColor(['사랑'], '파랑', '빨강', 'word'), 'pass');
});
test('앞사람 말이 고쳐진 뒤에 이어진 말도 새 말로 듣는다', () => {
  assert.deepEqual(freshSpeech(['빨간색 파랑'], '빨강', true, 2500), ['파랑']);
  assert.equal(freshSpeech(['빨간색'], '빨강', true, 300), null);
  assert.deepEqual(freshSpeech(['57 30'], '오십칠', true, 2000), ['30']);
});

test('지뢰 밟기: 비슷한 발음과 붙여 적힌 말', () => {
  for (const said of ['선진', '천진', '전신', '정진', '전지', '건진', '청진', '전 진', '직진', '한 칸 더']) assert.deepEqual(mineWords([said]), ['go'], said);
  for (const said of ['동과', '통화', '동화', '효과', '패스', '넘길게요']) assert.deepEqual(mineWords([said]), ['pass'], said);
  assert.deepEqual(mineWords(['전진전진']), ['go', 'go']);
  assert.deepEqual(mineWords(['선진천진통과']), ['go', 'go', 'pass']);
  for (const said of ['잠깐만', '먼저 해', '천천히', '완전 진짜', '정말', '사진', '누구 차례야', '먼지']) assert.deepEqual(mineWords([said]), [], said);
});
test('지뢰 밟기: 연달아 한 같은 말', () => {
  const f = (list, spent, same, elapsed) => freshSpeech(list, spent, same, elapsed, () => true, mineTokens);
  assert.deepEqual(f(['전진전진'], '전진', true, 100), ['전진']);
  assert.deepEqual(f(['전진 전진'], '선진', true, 100), ['전진']);
  assert.equal(f(['전진'], '선진', true, 100), null);
  assert.equal(f(['전진'], '전진', false, 100), null);
  assert.deepEqual(f(['전진'], '전진', false, 800), ['전진']);
  assert.deepEqual(f(['전진 통과'], '전진', false, 300), ['통과']);
});
test('초성게임: 숫자나 비슷한 소리로 적힌 말', () => {
  assert.equal(hearInitials(['52'], 'ㅇㅇ').word, '오이');
  assert.deepEqual(hearInitials(['카수'], 'ㄱㅅ'), { word: '카수', result: 'ok', near: true });
  assert.equal(hearInitials(['음 가수 있잖아'], 'ㄱㅅ').word, '가수');
  assert.equal(hearInitials(['나무'], 'ㄱㅅ').result, 'wrong');
  assert.deepEqual(freshSpeech(['가수감사'], '가수', true, 500, (l) => l[0] === '감사'), ['감사']);
  assert.equal(freshSpeech(['오십이십'], '오십', true, 500, () => true), null);
});

test('여러 사람이 빠르게 이어서 말한 답을 순서대로 읽는다', () => {
  const cases = { '57 30': [57, 30], 오십칠: [57], '오십 칠': [57], '오십칠 삼십': [57, 30], 오십칠삼십: [57, 30], 5730: [57, 30], 이십오십: [20, 50], '이십 삼십 사십': [20, 30, 40], '음 57이요': [57], '30 아니 40': [40], 100: [100], 백: [100], 쉰일곱: [57], '57 57': [57], 뭐야: [] };
  for (const [said, want] of Object.entries(cases)) assert.deepEqual(numbersIn(said), want, said);
  for (let n = 1; n <= 100; n++) assert.deepEqual(numbersIn(String(n)), [n]);
  const two = LINES.find((l) => l.name === '2호선').list, run = (...t) => stationRun(two, t);
  assert.deepEqual(run('강남 역삼 선릉'), ['강남', '역삼', '선릉']);
  assert.deepEqual(run('강남역역삼역선릉역'), ['강남', '역삼', '선릉']);
  assert.deepEqual(run('강남역삼선릉'), ['강남', '역삼', '선릉']);
  assert.deepEqual(run('역 역삼역'), ['역삼']);
  assert.deepEqual(run('을지로 삼가 시청'), ['을지로3가', '시청']);
  assert.deepEqual(run('음 강남'), ['강남']);
  assert.deepEqual(run('아니 근데 강남 가면 뭐 있어'), []);
  for (const l of LINES) for (const n of l.list) assert.deepEqual(stationRun(l.list, [n]), [n], l.name + n);
  assert.deepEqual(freshSpeech(['강남역 역삼역'], '강남', true, 300, (x) => run(...x).length > 0).flatMap((x) => run(x)), ['역삼']);
  assert.deepEqual(initialsRun(['가수 감사'], 'ㄱㅅ'), ['가수', '감사']);
  assert.deepEqual(initialsRun(['가수감사'], 'ㄱㅅ'), ['가수', '감사']);
  assert.deepEqual(initialsRun(['가수 감사'], 'ㄱㅅ', ['가수']), []);
});
test('멀리서 말해 조금 틀리게 적힌 답', () => {
  const two = LINES.find((l) => l.name === '2호선').list, every = LINES.flatMap((l) => l.list);
  assert.equal(nearStation(two, ['선능'], every), '선릉');
  assert.equal(nearStation(two, ['역산'], every), '역삼');
  assert.equal(nearStation(two, ['부산'], every), undefined);
  assert.equal(nearStation(two, ['잠깐만'], every), undefined);
  assert.equal(nearNumber('오시칠', 1, 100), 57);
  assert.equal(nearNumber('뭐라고', 1, 100), null);
});

test('조건 지하철: 역이 충분하고 조건에 맞는다', () => {
  for (const count of [3, 5, 8, 12]) for (const level of ['easy', 'normal', 'hard']) {
    const list = questions(['seoul'], level, count);
    assert.ok(list.length >= 3, `${count}명 ${level} ${list.length}`);
    for (const q of list) assert.ok(q.list.length >= 15 && new Set(q.list).size === q.list.length, q.name);
  }
  const of = (id, area = 'seoul') => stationsFor(CONDITIONS.find((c) => c.id === id), [area]);
  assert.ok(of('three').includes('서울역') && !of('three').includes('강남'));
  assert.ok(of('open').includes('회기') && !of('open').includes('강남'));
  assert.ok(of('change').includes('이수') && !of('change').includes('신촌') && !of('change').includes('양평'));
  const seoul = new Set(LINES.flatMap(AREAS[0].part));
  for (const n of ['연천', '천안', '하남시청', '광명사거리', '판교', '부평구청', '지축', '과천']) assert.ok(!seoul.has(n), n);
  for (const n of ['도봉산', '온수', '금천구청', '강일', '마천', '개화', '양원', '수서', '관악산', '남태령']) assert.ok(seoul.has(n), n);
  // 조건에 맞는 역은 모두 말로 알아들을 수 있다
  for (const q of questions(['capital'], 'mix', 5)) for (const n of q.list) assert.deepEqual(stationRun(q.list, [n]), [n], q.name + n);
});

test('병뚜껑 컬링: 거리, 부딪침, 벌칙', () => {
  const cap = (id, x, y, v = [0, 0]) => ({ id, x, y, vx: v[0], vy: v[1] });
  assert.equal(launchSpeed(0, 300), null);
  assert.equal(launchSpeed(0, -10), null);
  const far = (speed) => 104 - restCaps([cap(0, 50, 104, launchSpeed(0, -speed))], 0).caps[0].y;
  assert.ok(Math.abs(far(400) - 44) < 1 && Math.abs(far(800) - 88) < 1.5);
  assert.deepEqual(restCaps([cap(0, 50, 104, launchSpeed(0, -1000))], 0), { caps: [], reach: true });
  assert.equal(restCaps([cap(0, 50, 104, launchSpeed(0, -100))], 0).reach, false);
  // 끝에 있던 뚜껑은 밀려 떨어지고 친 뚜껑은 남는다
  const hit = restCaps([cap(0, 50, 5), cap(1, 50, 104, launchSpeed(0, -890))], 1).caps;
  assert.deepEqual(hit.map((c) => c.id), [1]);
  assert.deepEqual(curlLosers([1, 0], hit), [0]);
  assert.deepEqual(curlLosers([1, 0], [cap(0, 10, 5), cap(1, 50, 30)]), [1]);
  // 뚜껑이 많아도 언젠가 멈추고 서로 겹치지 않는다
  for (let n = 0; n < 60; n++) {
    let caps = [];
    for (let id = 0; id < 12; id++) caps = restCaps([...caps, cap(id, 50, 104, launchSpeed(Math.random() * 420 - 210, -520 - Math.random() * 470))], id).caps;
    for (const a of caps) { assert.ok(a.y >= 0 && a.x >= 0 && a.x <= CURL.WIDTH); for (const b of caps) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > CURL.R * 2 - 1); }
  }
});

test('컬링: 떼는 순간 느려져도 가장 빨랐던 빠르기로 날린다', () => {
  const path = []; // 0.1초 동안 300cm/초로 밀다가 0.03초 동안 느려진다
  for (let t = 0; t <= 130; t += 8) path.push({ x: 50, y: 104 - (t <= 100 ? t * 0.3 : 30 + (t - 100) * 0.05), t });
  const [vx, vy] = flickSpeed(path);
  assert.ok(vx === 0 && Math.abs(vy + 300) < 15);
  assert.deepEqual(flickSpeed([{ x: 50, y: 104, t: 0 }]), [0, 0]);
});

test('야바위: 섞은 뒤 구슬 자리와 난이도', () => {
  for (let round = 1; round <= 12; round++) for (const level of ['normal', 'hard', 'hell']) for (let first = 0; first < 4; first++) {
    const info = shellRound(round, level), { cups, times, ms } = info, plan = shellPlan(info, first);
    assert.ok(cups >= 4 && cups <= 5 && ms >= 100 && plan.length === times);
    let row = Array.from({ length: cups }, (_, i) => i);
    for (const { moves, fake } of plan) {
      const from = moves.map((m) => m[0]), to = moves.map((m) => m[1]);
      assert.deepEqual([...from].sort(), [...to].sort()); // 빈자리나 겹치는 잔이 없다
      assert.ok(new Set(from).size === from.length && moves.every(([a, b]) => a !== b));
      if (!fake) { const next = [...row]; for (const [a, b] of moves) next[b] = row[a]; row = next; }
    }
    for (let s = 0; s < cups; s++) assert.equal(row[shellEnd(s, plan)], s);
  }
  // 어려울수록 빠르고, 구슬은 자주 움직인다
  assert.ok(shellRound(1, 'hell').ms < shellRound(1, 'hard').ms && shellRound(1, 'hard').ms < shellRound(1, 'normal').ms);
  let moved = 0;
  for (let n = 0; n < 200; n++) { const plan = shellPlan(shellRound(1, 'normal'), 1); let at = 1; for (const step of plan) { const next = shellEnd(at, [step]); if (next !== at) moved++; at = next; } }
  assert.ok(moved / 200 / shellRound(1, 'normal').times > 0.55);
});

test('배신자와 나 혼자 숫자: 걸린 사람', () => {
  const T = true, F = false;
  assert.deepEqual(traitorLosers([F, F, F], 1), []);
  assert.deepEqual(traitorLosers([F, T, F], 1), [0, 2]);
  assert.deepEqual(traitorLosers([T, T, F], 1), [0, 1]);
  assert.deepEqual(traitorLosers([T, T, F, F], 2), [2, 3]);
  assert.deepEqual(traitorLosers([T, T, T, F], 2), [0, 1, 2]);
  assert.deepEqual(traitorLosers([T, T], 1), [0, 1]);
  assert.deepEqual(aloneLosers([1, 1, 2, 3, 3], 'same').losers, [0, 1, 3, 4]);
  assert.deepEqual(aloneLosers([1, 2, 3], 'same').losers, []);
  assert.deepEqual(aloneLosers([1, 1, 4, 3, 5], 'one'), { losers: [0, 1, 2, 4], alive: 3 });
  assert.deepEqual(aloneLosers([1, 1, 2, 2], 'one'), { losers: [0, 1, 2, 3], alive: null });
  assert.deepEqual(aloneLosers([1, 1, 1, 2, 2], 'most').losers, [0, 1, 2]);
  assert.deepEqual(aloneLosers([1, 1, 2, 2, 5], 'most').losers, [0, 1, 2, 3]);
  assert.deepEqual(aloneLosers([1, 2, 3], 'most').losers, []);
});

test('전선 자르기: 색마다 같은 수이고, 뽑은 색만 잘라도 반드시 폭탄에 닿는다', () => {
  for (let people = 3; people <= 12; people++) {
    const turns = [];
    for (let n = 0; n < 200; n++) {
      const game = { ...makeWires(people), cut: [] }, counts = WIRE_COLORS.map((_, c) => wiresOf(game, c).length);
      assert.ok(counts.every((c) => c === counts[0]) && game.bomb < game.wires.length);
      let turn = 1;
      for (; turn < 1000; turn++) {
        const list = wireWheel(game), gone = WIRE_COLORS.filter((_, c) => !wiresOf(game, c).length).length;
        assert.ok(Math.abs(list.reduce((sum, s) => sum + s.share, 0) - 1) < 1e-9);
        assert.equal(list.length, WIRE_COLORS.length - gone + (gone ? 1 : 0));
        assert.ok((list.find((s) => s.color < 0)?.share || 0) <= 0.2);
        const { color } = list[pickShare(list.map((s) => s.share))];
        if (color < 0) continue; // 통과
        const open = wiresOf(game, color);
        assert.ok(open.length);
        const pick = open[Math.floor(Math.random() * open.length)];
        assert.ok(!game.cut.includes(pick));
        if (pick === game.bomb) break;
        game.cut.push(pick);
      }
      assert.ok(turn < 1000);
      turns.push(turn);
    }
    const middle = turns.sort((a, b) => a - b)[100] / people;
    assert.ok(middle > 0.7 && middle < 3.4, `${people}명 ${middle}`);
  }
});

test('구슬 떨구기: 반드시 칸에 들어가고 여러 칸으로 흩어진다', () => {
  assert.deepEqual(dropSlots(['가', '나']), ['가', '나', '가', '나', '가', '나']);
  assert.equal(dropSlots(Array(7).fill('가')).length, 7);
  assert.deepEqual(dropSlots([]), []);
  for (const slots of [6, 7, 9, 12]) {
    const { pins, ball, pin, gap } = dropPins(slots);
    assert.ok((ball + pin) * 2 < gap); // 핀 사이를 지날 수 있다
    assert.ok(pins.every(([, y]) => y < DROP.HEIGHT - ball * 2));
    for (const x of [10, 50, 90]) {
      const seen = {};
      for (let n = 0; n < 120; n++) { const { slot, path } = dropBall(slots, x); assert.ok(slot >= 0 && slot < slots && path.length < 14 * 60, `멈춤 ${slots} ${x}`); seen[slot] = (seen[slot] || 0) + 1; }
      assert.ok(Object.keys(seen).length >= 3 && Math.max(...Object.values(seen)) < 90, JSON.stringify([slots, x, seen]));
    }
  }
});

test('쿼티 키보드: 두벌식으로 한글이 조합되고 지우기는 자모 하나씩', async () => {
  const { EMPTY, addJamo, dropJamo, shape } = await import('../js/hangul.js');
  const type = (keys) => { let now = EMPTY, out = ''; for (const k of keys) { const made = addJamo(now, k); out += made.done; now = made.now; } return out + shape(now); };
  for (const [keys, want] of [['ㅅㅜㄹㅇㅣㅈㅔㅇㅣㄹ', '술이제일'], ['ㄱㅏㅂㅅㅇㅣ', '값이'], ['ㄱㅏㅂㅅㅣ', '갑시'], ['ㄷㅏㄹㄱㅇㅡㄹ', '닭을'], ['ㅇㅗㅐㄱㅡㄹㅐ', '왜그래'], ['ㅃㅏㄹㄹㅣ', '빨리'], ['ㄱㄱㅏ', 'ㄱ가'], ['ㅋㅋㅋ', 'ㅋㅋㅋ'], ['ㅏㅏ', 'ㅏㅏ'], ['ㅇㅣㅆㅓ', '있어'.replace('있어', '이써')], ['ㅇㅣㅆㅇㅓ', '있어'], ['ㄱㅏㄸㅏ', '가따'], ['ㅇㅡㅣㅅㅏ', '의사']]) assert.equal(type(keys), want);
  let now = EMPTY; for (const k of 'ㄷㅏㄹㄱ') now = addJamo(now, k).now;
  const seen = []; while (shape(now)) { seen.push(shape(now)); now = dropJamo(now); }
  assert.deepEqual(seen, ['닭', '달', '다', 'ㄷ']);
});

test('말로 하는 게임: 인원마다 조건이 알맞고 이름을 읽어 준다', async () => {
  const { TALKS, fingersFor } = await import('../js/talks.js');
  const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1)), any = (list) => list[rand(0, list.length - 1)];
  assert.equal(new Set(TALKS.map((t) => t.id)).size, TALKS.length);
  const deal = (t, people) => t.draw(people, { rand, any, mix: shuffle, question: () => '제일 웃긴 사람' });
  for (const t of TALKS) for (let people = 3; people <= 12; people++) for (let n = 0; n < 20; n++) {
    const { facts, say, how } = deal(t, people);
    assert.ok((facts.length || t.fixed) && how.length && say.length > 4);
    assert.doesNotMatch(JSON.stringify([facts, say, how]), /undefined|NaN/);
    assert.doesNotMatch(JSON.stringify([facts, say]), /번부터|돌린 사람/);
  }
  for (let n = 0; n < 100; n++) {
    const nums = deal(TALKS.find((t) => t.id === 'g369'), 5).facts[0][1].split(' · ');
    assert.ok(new Set(nums).size === 3 && nums.every((x) => x >= 1 && x <= 9));
  }
  assert.ok(fingersFor(3)[1] < fingersFor(12)[1]);
  for (const [id, two] of [['death', 2], ['g007', 2], ['dumpling', 2]]) assert.equal(new Set(Array.from({ length: 60 }, () => deal(TALKS.find((t) => t.id === id), 5).title)).size, two);
  for (let people = 3; people <= 12; people++) {
    const seats = deal(TALKS.find((t) => t.id === 'seat'), people).facts.map(([, to]) => parseInt(to, 10));
    assert.ok(new Set(seats).size === people && seats.every((to, i) => to !== i + 1 && to >= 1 && to <= people));
  }
  for (const id of ['market', 'mountain']) {
    const all = Array.from({ length: 60 }, () => deal(TALKS.find((t) => t.id === id), 5));
    assert.deepEqual([...new Set(all.map((d) => d.facts[0][1]))].sort(), ['반시계', '시계']);
    assert.ok(all.every((d) => d.say.includes(`${d.facts[0][1]} 방향`)));
  }
  const son = Array.from({ length: 60 }, () => deal(TALKS.find((t) => t.id === 'son'), 5));
  assert.equal(new Set(son.map((d) => d.facts[1][1])).size, 2);
  for (const { facts, say, how } of son) for (const text of [say, how[2]]) assert.equal(text.includes('마지막까지 남은'), facts[1][1] === '끝까지 남은 사람');
  const repeat = new Set(Array.from({ length: 60 }, () => deal(TALKS[0], 5).facts[1][1]));
  assert.deepEqual([...repeat].sort(), ['금지', '허용']);
});

test('사람 번호는 횟수가 아니라 번호로 읽는다', () => {
  assert.equal(readNo('3번! 엎드리세요!'), '삼번! 엎드리세요!');
  assert.deepEqual(Array.from({ length: 12 }, (_, i) => readNo(i + 1 + '번')), ['일번', '이번', '삼번', '사번', '오번', '육번', '칠번', '팔번', '구번', '십번', '십일번', '십이번']);
  assert.equal(readNo('오른쪽 2번째'), '오른쪽 2번째');
});
