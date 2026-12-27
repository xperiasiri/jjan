import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { toNumber, findStation, seats, seatName, spinTo, shares, pickShare, CATEGORIES, isChecked, toggleCategory, linesIn, headCount, runRace } from '../js/logic.js';
import { LINES } from '../js/lines.js';

test('말한 숫자 읽기', () => {
  assert.deepEqual(['57', '오십칠', '백', '십', '칠 번', '아 뭐야'].map(toNumber), [57, 57, 100, 10, 7, null]);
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
