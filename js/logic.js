// 화면과 무관한 판정 로직. test/logic.test.mjs 에서 검사한다.
export const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
export const pick = (list) => list[rand(0, list.length - 1)];

const NATIVE = { 세: 3, 네: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 아홉: 9, 열: 10, 열한: 11, 열두: 12 };
/** "6명", "여섯 명" → 6, 없으면 null */
export function headCount(text) {
  const m = text.replace(/\s/g, '').match(/(\d+|열한|열두|열|세|네|다섯|여섯|일곱|여덟|아홉)명/);
  return m ? NATIVE[m[1]] || Number(m[1]) : null;
}

/**
 * 술잔 경마의 경주를 미리 만든다. 모두 같은 규칙으로 달리므로 이길 확률이 같다.
 * track[i][s]: s칸째의 위치(1이 결승선), events[i][s]: 그때 일어난 일, times[i]: 들어온 시각(칸)
 */
export function runRace(count) {
  const track = Array.from({ length: count }, () => [0]);
  const events = track.map(() => []);
  const state = track.map(() => ({ kind: '', left: 0 }));
  const SPEED = { '': 1, sprint: 2.1, stumble: 0.4, fall: 0 };
  while (track.some((t) => t[t.length - 1] < 1)) {
    const mean = track.reduce((sum, t) => sum + Math.min(1, t[t.length - 1]), 0) / count;
    track.forEach((t, i) => {
      const s = state[i], at = t[t.length - 1];
      if (s.left > 0) s.left--; else s.kind = '';
      if (!s.kind && Math.random() < 0.13) {
        s.kind = pick(['sprint', 'sprint', 'stumble', 'fall']);
        s.left = 2;
      }
      events[i].push(s.kind);
      // 너무 벌어지지 않게 뒤처진 쪽을 조금 밀어 준다
      const catchUp = Math.min(1.5, Math.max(0.6, 1 + (mean - at) * 2));
      t.push(at + (0.6 + Math.random() * 0.8) * SPEED[s.kind] * catchUp / 32);
    });
  }
  const times = track.map((t) => {
    const s = t.findIndex((x) => x >= 1);
    return s - 1 + (1 - t[s - 1]) / (t[s] - t[s - 1]);
  });
  return { track, events, times };
}

const DIGIT = { 일: 1, 이: 2, 삼: 3, 사: 4, 오: 5, 육: 6, 륙: 6, 칠: 7, 팔: 8, 구: 9 };

/** "57", "오십칠", "백" 처럼 말한 숫자를 읽는다. 숫자가 아니면 null */
export function toNumber(text) {
  const t = text.replace(/[\s!.,?]/g, '').replace(/(번|요)+$/, '');
  if (/^\d+$/.test(t)) return Number(t);
  if (t === '백') return 100;
  const m = t.match(/^(?:([이삼사오육륙칠팔구])?(십))?([일이삼사오육륙칠팔구])?$/);
  if (!t || !m) return null;
  return (m[2] ? (m[1] ? DIGIT[m[1]] : 1) * 10 : 0) + (m[3] ? DIGIT[m[3]] : 0);
}

const ALIAS = { 이수: '총신대입구', 당고개: '불암산', 뚝섬유원지: '자양' };

export const normStation = (v) => v
  .replace(/\(.*?\)/g, '')
  .replace(/[\s.,·!?]/g, '')
  .replace(/삼가$/, '3가').replace(/사가$/, '4가').replace(/오가$/, '5가')
  .replace(/역$/, '');

/** 음성 후보들 중 노선에 있는 역을 찾는다. 없으면 undefined */
export function findStation(list, heard) {
  const match = (h) => list.find((n) => normStation(n) === h || n.split('·').some((p) => normStation(p) === h));
  for (const raw of heard) {
    const h = normStation(raw);
    const found = match(h) || (ALIAS[h] && match(normStation(ALIAS[h])));
    if (found) return found;
  }
}

/** 지하철 게임 첫 화면의 체크 항목. groups 는 lines.js 의 group 값 */
const CAPITAL = ['서울', '광역철도', '인천', '경전철'];
export const CATEGORIES = [
  { id: 'seoul', name: '서울 지하철', groups: ['서울'] },
  { id: 'capital', name: '수도권 전체', groups: CAPITAL },
  { id: 'wide', name: '광역철도', groups: ['광역철도'] },
  { id: 'incheon', name: '인천 지하철', groups: ['인천'] },
  { id: 'light', name: '경전철', groups: ['경전철'] },
  { id: 'busan', name: '부산 지하철', groups: ['부산'] },
  { id: 'daegu', name: '대구 지하철', groups: ['대구'] },
  { id: 'daejeon', name: '대전 지하철', groups: ['대전'] },
  { id: 'gwangju', name: '광주 지하철', groups: ['광주'] }
];

/** 체크 상태는 묶음(group) 목록으로 저장한다. 항목의 묶음이 모두 들어 있으면 체크 */
export const isChecked = (groups, category) => category.groups.every((g) => groups.includes(g));
export function toggleCategory(groups, category) {
  return isChecked(groups, category)
    ? groups.filter((g) => !category.groups.includes(g))
    : [...new Set([...groups, ...category.groups])];
}
export const linesIn = (lines, groups) => lines.filter((l) => groups.includes(l.group));

/** 참가 인원으로 정하는 룰렛 대상. 5명이면 본인, 왼1, 왼2, 오1, 오2 (짝수면 왼쪽이 한 명 많다) */
export function seats(count) {
  const right = Math.floor((count - 1) / 2), left = count - 1 - right;
  const side = (name, n) => Array.from({ length: n }, (_, i) => name + (i + 1));
  return ['본인', ...side('왼', left), ...side('오', right)];
}
const NTH = ['첫', '두', '세', '네', '다섯', '여섯'];
/** 바퀴에는 '왼2'로 짧게 적고, 결과에서는 '왼쪽 두 번째'로 풀어 읽는다 */
export const seatName = (s) => (s === '본인' ? s : `${s[0] === '왼' ? '왼쪽' : '오른쪽'} ${NTH[s.slice(1) - 1]} 번째`);

/** 룰렛 칸의 비율(합 1). self 번째 칸이 percent% 를 갖고 나머지는 똑같이 나눈다. percent 가 0이면 모두 같다 */
export function shares(size, self = -1, percent = 0) {
  if (self < 0 || !percent) return Array(size).fill(1 / size);
  return Array.from({ length: size }, (_, i) => (i === self ? percent / 100 : (1 - percent / 100) / (size - 1)));
}
/** 비율대로 하나를 뽑는다 */
export function pickShare(list) {
  let r = Math.random();
  for (let i = 0; i < list.length; i++) { r -= list[i]; if (r < 0) return i; }
  return list.length - 1;
}

/** 룰렛: index 칸이 위쪽 바늘에 오도록 하는 다음 회전 각도. 칸 안에서 멈추는 자리는 조금씩 다르다 */
export function spinTo(current, index, list, direction = 1) {
  const before = list.slice(0, index).reduce((a, b) => a + b, 0);
  const want = -(before + list[index] * (0.15 + Math.random() * 0.7)) * 360;
  const delta = ((((want - current) * direction) % 360) + 360) % 360;
  return current + direction * (1440 + delta);
}

export const textOn = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return r * 0.299 + g * 0.587 + b * 0.114 > 120 ? '#15132b' : '#ffffff';
};
