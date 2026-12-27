import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { toNumber, findStation, spinTo, CATEGORIES, isChecked, toggleCategory, linesIn } from '../js/logic.js';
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
    rot = spinTo(rot, index, size, dir);
    assert.equal(Math.floor((((-rot % 360) + 360) % 360) / (360 / size)), index);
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

test('오프라인 저장 목록의 파일이 모두 있다', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  const files = sw.slice(sw.indexOf('const FILES'), sw.indexOf('];')).match(/'[^']+'/g).map((s) => s.slice(1, -1));
  for (const f of files.filter((x) => x !== './')) assert.ok(existsSync(new URL('../' + f, import.meta.url)), f);
});
