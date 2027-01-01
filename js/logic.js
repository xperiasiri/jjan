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

const TENS = { 열: 10, 스물: 20, 스무: 20, 서른: 30, 마흔: 40, 쉰: 50, 예순: 60, 일흔: 70, 여든: 80, 아흔: 90 };
const ONES = { 하나: 1, 한: 1, 둘: 2, 두: 2, 셋: 3, 세: 3, 넷: 4, 네: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 아홉: 9 };
const PURE_KOREAN = new RegExp(`^(${Object.keys(TENS).join('|')})?(${Object.keys(ONES).join('|')})?$`);

/** "57", "오십칠", "쉰일곱", "백" 처럼 말한 숫자를 읽는다. 숫자가 아니면 null */
export function toNumber(text) {
  const t = text.replace(/[\s!.,?]/g, '').replace(/(번|요)+$/, '');
  if (!t) return null;
  if (/^\d+$/.test(t)) return Number(t);
  if (t === '백') return 100;
  const m = t.match(/^(?:([이삼사오육륙칠팔구])?(십))?([일이삼사오육륙칠팔구])?$/);
  if (m) return (m[2] ? (m[1] ? DIGIT[m[1]] : 1) * 10 : 0) + (m[3] ? DIGIT[m[3]] : 0);
  const k = t.match(PURE_KOREAN);
  return k ? (TENS[k[1]] || 0) + (ONES[k[2]] || 0) : null;
}

/** "음 오십칠이요", "57 할게" 처럼 다른 말이 섞여도 숫자를 찾는다. 여러 개면 마지막에 말한 것 */
export function numberIn(text) {
  const read = (s) => toNumber(s) ?? toNumber(s.replace(/[\s!.,?]/g, '').replace(/(이요|이야|이에요|입니다|으로|로|할게요?|갈게요?)$/, ''));
  const whole = read(text);
  if (whole !== null) return whole;
  const words = text.split(/[\s,.!?]+/).filter(Boolean);
  for (let i = words.length - 1; i >= 0; i--) {
    // 한 글자짜리 "이", "두" 는 숫자가 아닌 말일 때가 많다
    if (words[i].length < 2 && !/\d/.test(words[i])) continue;
    const n = read(words[i]);
    if (n !== null) return n;
  }
  const digits = text.match(/\d+/g);
  return digits ? Number(digits[digits.length - 1]) : null;
}

/** 띄지 않고 붙은 숫자들을 나눈다. "오십칠삼십" → [57, 30], "5730" → [57, 30]. 나눌 수 없으면 null */
function splitNumbers(t) {
  if (!t) return [];
  if (/^\d+$/.test(t)) return Number(t) <= 100 ? [Number(t)] : t.length % 2 ? null : t.match(/../g).map(Number);
  for (let n = Math.min(5, t.length); n > 0; n--) {
    // "이십오십" 은 25 와 10 이 아니라 20 과 50 이다
    if (t[n] === '십' && n > 1 && DIGIT[t[n - 1]]) continue;
    const first = toNumber(t.slice(0, n)), rest = first === null ? null : splitNumbers(t.slice(n));
    if (rest) return [first, ...rest];
  }
  return null;
}
/** 여러 사람이 빠르게 이어서 말한 숫자를 순서대로 읽는다. "57 30" → [57, 30]. "아니" 로 고쳐 말하면 마지막 것만 */
export function numbersIn(text) {
  const words = text.split(/[\s,.!?]+/).filter(Boolean), out = [];
  for (let i = 0; i < words.length;) {
    let took = 1, found = null;
    for (let n = Math.min(3, words.length - i); n > 0 && !found; n--) {
      const part = words.slice(i, i + n);
      if (n > 1 && part.some((w) => /\d/.test(w))) continue; // "57 30" 은 5730 이 아니다
      const joined = part.join('').replace(/(번|이요|이야|이에요|입니다|으로|로|요|할게요?|갈게요?)$/, '');
      if (n > 1) { const one = toNumber(joined); if (one !== null) { found = [one]; took = n; } } // "오십 칠" 은 57
      else if (words.length === 1 || joined.length > 1 || /\d/.test(joined)) found = splitNumbers(joined);
    }
    if (found) out.push(...found);
    i += took;
  }
  const list = out.filter((n, i) => n !== out[i - 1]);
  if (!list.length) { const n = numberIn(text); return n === null ? [] : [n]; }
  return /아니/.test(text) ? list.slice(-1) : list;
}
const sino = (n) => (n === 100 ? '백' : (n > 19 ? '일이삼사오육칠팔구'[Math.floor(n / 10) - 1] : '') + (n > 9 ? '십' : '') + (n % 10 ? '일이삼사오육칠팔구'[n % 10 - 1] : ''));
/** 멀리서 말해 조금 틀리게 적힌 숫자("오시칠" → 57). 소리가 비슷한 숫자가 하나뿐일 때만 */
export function nearNumber(text, low, high) {
  const said = jamo(text.replace(/\s/g, ''));
  if (text.replace(/\s/g, '').length < 3) return null;
  const near = [];
  for (let n = low; n <= high; n++) if (sino(n).length > 2 && distance(said, jamo(sino(n))) <= 1) near.push(n);
  return near.length === 1 ? near[0] : null;
}

/**
 * 안드로이드는 이어서 한 말을 앞말에 붙여 "57 30" 처럼 보낸다. 이미 쓴 말(spent)을 떼고 새로 한 말만 남긴다.
 * 새로 한 말이 없으면 null. same: 이미 쓴 결과와 같은 칸인지, elapsed: 그 말을 쓴 뒤 지난 시간(ms)
 */
export function freshSpeech(list, spent, same, elapsed, isAnswer = () => false, tokens = null) {
  if (!spent) return list;
  if (tokens) {
    // "전진" 처럼 같은 말을 연달아 하는 게임은 글자가 아니라 낱말 수로 센다. 붙여 적혀도("전진전진"), 앞말이 고쳐져도 된다
    const old = tokens(spent), all = list.map(tokens), now = all.find((t) => t.length > old.length) || all[0];
    const goesOn = now.length > old.length && old.every((t, i) => t === now[i]);
    if (same) return now.length > old.length ? [now.slice(old.length).join(' ')] : null;
    if (list[0] === spent) return elapsed < 700 ? null : list;
    if (now.length === old.length && list[0].startsWith(spent) && elapsed !== Infinity) return null; // "전진 전" 처럼 뒷말이 들리는 중
    return old.length && goesOn && elapsed !== Infinity ? [now.slice(old.length).join(' ')] : list;
  }
  if (list[0] === spent) return same || elapsed < 1500 ? null : list;
  if (!list[0].startsWith(spent)) {
    if (!same) return list;
    // "빨강" 이 "빨간색" 으로 고쳐진 뒤에 이어진 말("빨간색 파랑")은 낱말 수로 앞말을 떼어 낸다
    const count = spent.split(/\s+/).length, more = list.map((t) => t.split(/\s+/).slice(count).join(' ')).filter((t) => t.length > 1);
    return more.length ? more : null;
  }
  const rest = list.filter((t) => t.startsWith(spent)).map((t) => t.slice(spent.length));
  // "오십" 이 "오십칠" 로 고쳐진 것은 새로 한 말이 아니다. 띄어 썼거나 "5730" 처럼 숫자가 두 자리 이상 붙었을 때만 새 말로 본다
  // "가수감사" 처럼 붙여 적혔어도 뒷말만으로 답이 되면 새 말이다. "오십칠" 이 되는 숫자는 뺀다
  const joined = rest[0].length > 1 && !/^[\d\s일이삼사오육칠팔구십백]+$/.test(rest[0]) && !!isAnswer(rest);
  const added = joined || /^[\s,.]+\S/.test(rest[0]) || (/\d\d$/.test(spent) && /^\d\d/.test(rest[0]));
  // 곧바로 한 글자만 붙은 것은 "오십 칠" 처럼 앞말이 마저 들린 것이다
  const tail = rest[0].trim().length < 2 && elapsed < 1000;
  if (!added || tail) return same || elapsed < 1500 ? null : list;
  return rest.map((t) => t.replace(/^[\s,.]+/, '')).filter(Boolean);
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

const matches = (name, h) => name && (normStation(name) === h || name.split('·').some((p) => normStation(p) === h));
/** 붙여 적힌 역 이름들("강남역역삼역선릉역")을 끝까지 나눈다. 못 나누면 null */
function splitStations(list, text) {
  const names = list.flatMap((n) => [n, ...n.split('·')].map((p) => [normStation(p), n])).filter(([p]) => p);
  for (const [a, b] of Object.entries(ALIAS)) { const n = list.find((x) => matches(x, normStation(b))); if (n) names.push([a, n]); }
  names.sort((a, b) => b[0].length - a[0].length);
  const failed = new Set();
  const go = (i) => {
    if (i === text.length) return [];
    if (failed.has(i)) return null;
    for (const [p, n] of names) {
      if (!text.startsWith(p, i)) continue;
      const end = i + p.length, rest = (text[end] === '역' && go(end + 1)) || go(end);
      if (rest) return [n, ...rest];
    }
    failed.add(i);
    return null;
  };
  // 앞말("강남")을 떼고 남은 "역 역삼역" 처럼 "역"만 앞에 남기도 한다
  return go(0) || (text[0] === '역' ? go(1) : null);
}
/** 여러 사람이 빠르게 이어서 말한 역을 순서대로 찾는다. 역이 아닌 말이 더 많으면 잡담으로 본다 */
export function stationRun(list, heard) {
  const clean = (t) => t.replace(/[.,·!?]/g, '').replace(/삼가(?=역|\s|$)/g, '3가').replace(/사가(?=역|\s|$)/g, '4가').replace(/오가(?=역|\s|$)/g, '5가');
  let best = [];
  for (const raw of heard) {
    const text = clean(raw), whole = splitStations(list, text.replace(/\s/g, ''));
    if (whole?.length) return whole.filter((n, i) => n !== whole[i - 1]);
    const words = text.split(/\s+/).filter(Boolean), found = [];
    let odd = 0;
    for (let i = 0; i < words.length;) {
      let took = 1, got = null;
      for (let n = Math.min(3, words.length - i); n > 0 && !got; n--) { got = splitStations(list, words.slice(i, i + n).join('')); if (got?.length) took = n; else got = null; }
      if (got) found.push(...got); else odd++;
      i += took;
    }
    if (found.length > best.length && odd <= found.length) best = found;
  }
  return best.filter((n, i) => n !== best[i - 1]);
}
/** 멀리서 말해 조금 틀리게 적힌 역. 소리가 자모 하나만 다른 역이 이 노선에 하나뿐이고, 들은 말이 다른 노선의 역 이름이 아닐 때만 */
export function nearStation(list, heard, everywhere) {
  if (findStation(everywhere, heard.slice(0, 1))) return undefined;
  for (const raw of heard) {
    const h = normStation(raw);
    if (h.length < 2 || findStation(everywhere, [raw])) continue;
    const room = h.length > 4 ? 2 : 1, said = jamo(h);
    const near = list.filter((n) => [n, ...n.split('·')].some((p) => distance(said, jamo(normStation(p))) <= room));
    if (near.length === 1) return near[0];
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

/** 대상 바퀴의 칸. 본인 확률이 정해져 있으면 본인 칸을 쪼개 다른 사람 사이사이에 끼운다(합계 확률은 그대로) */
export function whoSlots(size, percent) {
  const parts = shares(size, 0, percent);
  if (!percent) return parts.map((share, item) => ({ item, share }));
  return parts.slice(1).flatMap((share, i) => [{ item: 0, share: parts[0] / (size - 1) }, { item: i + 1, share }]);
}
/** 벌칙 바퀴의 칸. 종류가 적으면 두 번씩 넣는다 */
export function penaltySlots(size) {
  const times = size < 5 ? 2 : 1;
  return Array.from({ length: size * times }, (_, i) => ({ item: i % size, share: 1 / (size * times) }));
}

/** 룰렛: index 칸이 위쪽 바늘에 오도록 하는 다음 회전 각도. at 은 칸에 막 들어온 곳이 0, 나가기 직전이 1 */
export function spinTo(current, index, list, direction = 1, at = 0.15 + Math.random() * 0.7) {
  const before = list.slice(0, index).reduce((a, b) => a + b, 0);
  const want = -(before + list[index] * (direction > 0 ? 1 - at : at)) * 360;
  const delta = ((((want - current) * direction) % 360) + 360) % 360;
  return current + direction * (1440 + delta);
}
/**
 * 막판 연출. 당첨 칸은 이미 정해져 있고 멈추는 모양만 고른다.
 * over: 앞 칸 끝에서 멈칫하다 넘어온다 / short: 다음 칸으로 넘어갈 듯하다 되돌아온다 / plain: 그냥 멈춘다
 * edge 는 멈칫하는 각도, end 는 최종 각도
 */
export function spinPlan(current, index, list, direction, kind) {
  const width = list[index] * 360, hair = Math.min(1.2, width * 0.1);
  const inside = Math.min(0.5, 6 / width);
  if (kind === 'plain') { const end = spinTo(current, index, list, direction); return { edge: end, end }; }
  const at = kind === 'over' ? inside : 1 - inside;
  const end = spinTo(current, index, list, direction, at);
  const edgeAt = kind === 'over' ? -hair / width : 1 - hair / width;
  return { edge: end + direction * (edgeAt - at) * width, end };
}

export const textOn = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return r * 0.299 + g * 0.587 + b * 0.114 > 120 ? '#15132b' : '#ffffff';
};

const CHO = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'];
/** '가수' → 'ㄱㅅ'. 한글이 아닌 글자가 있으면 null */
export function initials(word) {
  let out = '';
  for (const c of word) {
    const code = c.charCodeAt(0) - 0xac00;
    if (code < 0 || code > 11171) return null;
    out += CHO[Math.floor(code / 588)];
  }
  return out;
}
/**
 * 들은 말에서 초성에 맞는 단어를 찾는다. 음성인식 후보 중 하나라도 맞으면 맞은 것으로 본다.
 * 글자 수가 같은 한 단어인데 초성이 다르면 오답, 그 밖의 잡담은 null
 */
const ALIKE = (c) => ['ㄱㅋㄲ', 'ㄷㅌㄸ', 'ㅂㅍㅃ', 'ㅈㅊㅉ', 'ㅅㅆ'].find((g) => g.includes(c)) || c;
export function hearInitials(list, letters, used = []) {
  const n = letters.length;
  const strip = (w) => w.replace(/(입니다|이에요|이요|이야|있잖아|할게|요)$/, '');
  const options = list.flatMap((said) => {
    // "오이" 가 "52" 로 적히기도 한다
    const clean = said.replace(/\d/g, (d) => '영일이삼사오육칠팔구'[d]).replace(/[^가-힣 ]/g, '').trim();
    const words = clean.split(/ +/), pairs = words.slice(1).map((w, i) => words[i] + w);
    const parts = [clean.replace(/ /g, ''), ...words, ...pairs];
    return [...parts, ...parts.map(strip)];
  }).filter((w) => w.length === n);
  const choose = (fits) => fits.find((w) => !used.includes(w)) || fits[0];
  const word = choose(options.filter((w) => initials(w) === letters));
  if (word) return { word, result: used.includes(word) ? 'used' : 'ok' };
  // "가수" 가 "카수" 로 적히는 일이 많다. 소리가 비슷한 초성이 하나만 다르면 맞게 말한 것으로 본다
  const near = choose(options.filter((w) => { const c = initials(w); return c && [...c].every((x, i) => ALIKE(x) === ALIKE(letters[i])) && [...c].filter((x, i) => x !== letters[i]).length === 1; }));
  if (near && !used.includes(near)) return { word: near, result: 'ok', near: true };
  const first = (list[0] || '').trim();
  return first.length === n && initials(first) ? { word: first, result: 'wrong' } : null;
}

/** 빠르게 이어서 말한 단어들("가수 감사", "가수감사"). 모두 새로 나온 맞는 단어일 때만, 아니면 빈 목록 */
export function initialsRun(list, letters, used = []) {
  const n = letters.length;
  for (const said of list) {
    if (/아니/.test(said)) continue;
    const words = said.split(/\s+/).flatMap((w) => (w.length > n && w.length % n === 0 ? w.match(new RegExp(`.{${n}}`, 'g')) : [w])).filter((w, i, all) => w && w !== all[i - 1]);
    if (words.length > 1 && new Set(words).size === words.length && words.every((w) => initials(w) === letters && !used.includes(w))) return words;
  }
  return [];
}

/** 풍선이 터지는 순간의 [가장 빠른, 가장 늦은] 바람 양. 1은 한 차례에 넣는 가장 적은 양이다 */
export function balloonRange(size, level) {
  const [min, max] = { short: [0.6, 2], normal: [1, 4], long: [2.5, 7] }[level];
  return [Math.max(2, Math.round(size * min)), Math.round(size * max)];
}

/** 목표에 가까운 순서(order)와 가장 멀었던 사람(losers). 똑같이 멀면 함께 당첨 */
export function farthest(times, target) {
  const miss = times.map((t) => Math.abs(t - target));
  const worst = Math.max(...miss);
  return { order: miss.map((_, i) => i).sort((a, b) => miss[a] - miss[b]), losers: miss.flatMap((m, i) => (m === worst ? [i] : [])) };
}

export function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = rand(0, i); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

const ENDING = /(이에요|이예요|예요|에요|입니다|이요|이야|이지|지요|죠|요|야|이다)$/, COUNTER = /(가지|마리|개월|시간|손가락|바퀴|명|개|달|색|각|일|살|번)$/;
const FILLER = /^(음+|어+|아+|그+|저+|에+|흠+|잠깐만?|몰라요?|모르겠[어다]요?|패스)$/;
const squeeze = (text) => text.replace(/[^가-힣a-z0-9]/gi, '');
const bare = (word) => squeeze(word).replace(ENDING, '');

/** 말한 것(text)에 정답이 들어 있나. 한 글자 정답은 "개", "달" 처럼 다른 말에 섞이기 쉬워 낱말째로 비교한다 */
export function saysAnswer(text, answers) {
  const whole = squeeze(text), words = text.split(/\s+/).map(bare).filter(Boolean);
  return answers.some((a) => {
    if (typeof a !== 'number') return a.length > 1 ? whole.includes(a) : words.includes(a) || bare(text) === a;
    const read = (w) => toNumber(w) ?? toNumber(w.replace(COUNTER, ''));
    return read(bare(text)) === a || words.some((w) => read(w) === a);
  });
}
/**
 * 정답? 오답! 판정. truth 가 true 면 정답을, false 면 오답을 말해야 한다.
 * 'pass' 통과, 'wrong' 틀린 답, 'truth' 정답을 말해 버림, 'copy' 앞사람과 같은 답, null 은 답이 아닌 말("음…", "몰라")
 */
export function judgeQuiz(list, answers, truth, previous = '') {
  const words = list[0].split(/\s+/).filter((w) => !FILLER.test(squeeze(w)));
  if (!words.some(squeeze)) return null;
  if (truth) return list.some((t) => saysAnswer(t, answers)) ? 'pass' : 'wrong';
  if (saysAnswer(words.join(' '), answers)) return 'truth';
  return previous && bare(words.join('')) === previous ? 'copy' : 'pass';
}
export const quizKey = (text) => bare(text.split(/\s+/).filter((w) => !FILLER.test(squeeze(w))).join(''));

/** 지뢰 밟기: 말한 순서대로 전진은 'go', 통과는 'pass' */
export function mineTokens(text) {
  const out = [];
  // 띄어 적힌 한 글자들은 붙인다("전 진")
  const joined = text.replace(/[^가-힣a-z0-9 ]/gi, ' ').replace(/(^| )(\S) (?=\S( |$))/g, '$1$2');
  for (const word of joined.split(/\s+/)) {
    for (let i = 0, end = 0; i < word.length;) {
      const exact = word.slice(i).match(/^(?:(한칸더?|가자|고고|직진)|(넘겨|넘길|넘기|패스|패쓰|페스))/);
      if (exact) { out.push(exact[1] ? '전진' : '통과'); end = i += exact[0].length; continue; }
      const two = word.slice(i, i + 2);
      // 낱말 첫머리나 알아들은 말 바로 뒤에서만 비슷한 발음을 받는다
      const near = i === end;
      const kind = two === '전진' || (near && soundsLike(two, '전진', GO)) ? '전진' : two === '통과' || (near && soundsLike(two, '통과', PASS)) ? '통과' : '';
      if (kind) { out.push(kind); end = i += 2; } else i++;
    }
  }
  const single = text.replace(/\s/g, '');
  return out.length || !/^(한칸더?|고고)/.test(single) ? out : ['전진'];
}
const GO = /^(청진|성진|전친|천지|선지|천신|정징|존진|진진|진전|쩐진|던진|점진)$/, PASS = /^(동화|통화|효과|초과|투과|퉁과|통가|동가|통파)$/;
const soundsLike = (two, name, list) => two.length === 2 && !/^(먼지|번지|전기|전시|전집)$/.test(two) && (list.test(two) || distance(jamo(two), jamo(name)) <= 1);
export function mineWords(list) {
  for (const text of list) {
    const found = mineTokens(text);
    if (found.length) return found.map((w) => (w === '통과' ? 'pass' : 'go'));
  }
  return [];
}

export const HUES = {
  빨강: /빨강|빨간|빨갛|레드/, 파랑: /파랑|파란|파랗|블루/, 노랑: /노랑|노란|노랗|옐로/,
  초록: /초록|녹색|그린/, 보라: /보라|퍼플/, 하양: /하양|하얀|하얗|흰|화이트|백색/
};
/** 처음 말한 색 이름. 고쳐 말해도 처음 것으로 친다 */
export function saidColor(text) {
  const t = text.replace(/\s/g, '');
  const spots = Object.entries(HUES).map(([name, words]) => [t.search(words), name]).filter(([at]) => at >= 0);
  return spots.sort((a, b) => a[0] - b[0])[0]?.[1] || '';
}
const jamo = (text) => [...text.normalize('NFD')];
function distance(a, b) {
  let row = b.map((_, j) => j + 1);
  a.forEach((x, i) => {
    let corner = i, side = i + 1;
    row = row.map((up, j) => { const v = Math.min(up + 1, side + 1, corner + (x !== b[j])); corner = up; side = v; return v; });
  });
  return row[row.length - 1];
}
/** 소리가 자모 하나만 다른 색 이름. 예: 사랑→파랑, 초롱→초록, 한양→하양 */
export function nearColor(text) {
  const names = { 빨강: ['빨강', '빨간'], 파랑: ['파랑', '파란'], 노랑: ['노랑', '노란'], 초록: ['초록'], 보라: ['보라'], 하양: ['하양', '하얀'] };
  for (const word of text.split(/\s+/)) {
    const said = jamo(word.replace(/색?(이요|이에요|요)?$/, ''));
    for (const [name, forms] of Object.entries(names)) if (forms.some((f) => distance(said, jamo(f)) <= 1)) return name;
  }
  return '';
}
/** 'pass', 함정에 걸리면 trapName, 다른 색이면 'other', 색이 아닌 말이면 null */
export function judgeColor(list, answer, trap, trapName) {
  let said = list.map(saidColor).filter(Boolean);
  if (!said.length) said = list.map(nearColor).filter(Boolean); // "사랑" 처럼 비슷한 말로 잘못 적힌 것
  if (!said.length) return null;
  if (said.includes(answer)) return 'pass';
  return said[0] === trap ? trapName : 'other';
}

// ---- 병뚜껑 컬링 ---- 길이는 cm 로 친다. y = 0 이 상의 끝(낭떠러지)이고 아래로 갈수록 커진다
// y 는 낭떠러지까지 남은 거리. 화면에는 옆으로 눕혀 그려서 y 가 줄면 오른쪽으로 간다.
// START 는 휴대폰 왼쪽 가장자리(밀면 뒤로가기)에 손이 닿지 않게 안쪽으로 들여놓은 출발 자리다.
export const CURL = { WIDTH: 120, HEIGHT: 124, LINE: 90, START: 104, R: 6.2, FRICTION: 160 };
/** 손을 떼기 전 0.15초 가운데 가장 빨랐던 0.03초쯤의 빠르기. 손가락은 떼는 순간 느려지므로 마지막 값만 보면 약하게 나온다 */
export function flickSpeed(path) {
  const end = path[path.length - 1].t, near = path.filter((p) => end - p.t <= 150);
  let best = [0, 0];
  near.forEach((b, i) => {
    const a = near.slice(0, i).reverse().find((p) => b.t - p.t >= 25);
    if (!a) return;
    const v = [(b.x - a.x) / (b.t - a.t) * 1000, (b.y - a.y) / (b.t - a.t) * 1000];
    if (-v[1] > -best[1]) best = v;
  });
  return best;
}
/** 손가락 빠르기(cm/초)를 뚜껑의 처음 빠르기로 바꾼다. 가는 거리가 손가락 빠르기에 비례한다. 너무 약하거나 낭떠러지 쪽이 아니면 null */
export function launchSpeed(vx, vy) {
  const speed = Math.hypot(vx, vy);
  if (speed < 55 || vy > -speed * 0.3) return null;
  const v = Math.sqrt(2 * CURL.FRICTION * Math.min(260, speed * 0.11));
  return [vx / speed * v, vy / speed * v];
}
/** 뚜껑들을 dt 초만큼 움직인다. hit: 가장 세게 부딪친 빠르기, fell: 이번에 떨어진 뚜껑 */
export function slideCaps(caps, dt) {
  const { WIDTH, HEIGHT, R, FRICTION } = CURL;
  let hit = 0;
  for (const c of caps) {
    const v = Math.hypot(c.vx, c.vy);
    if (!v) continue;
    const k = Math.max(0, v - FRICTION * dt) / v;
    c.vx *= k; c.vy *= k;
    c.x += c.vx * dt; c.y += c.vy * dt;
    c.turn = (c.turn || 0) + c.vx * dt * 0.05 + v * dt * 0.02;
    if (c.x < R) { c.x = R; c.vx = Math.abs(c.vx) * 0.6; }
    if (c.x > WIDTH - R) { c.x = WIDTH - R; c.vx = -Math.abs(c.vx) * 0.6; }
    if (c.y > HEIGHT - R) { c.y = HEIGHT - R; c.vy = -Math.abs(c.vy) * 0.6; }
  }
  for (let i = 0; i < caps.length; i++) for (let j = i + 1; j < caps.length; j++) {
    const a = caps[i], b = caps[j], d = Math.hypot(b.x - a.x, b.y - a.y);
    if (d >= R * 2) continue;
    const nx = d ? (b.x - a.x) / d : 0, ny = d ? (b.y - a.y) / d : -1, push = (R * 2 - d) / 2;
    a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
    const near = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
    if (near <= 0) continue;
    const j2 = near * 0.92; // 같은 무게라 빠르기를 거의 그대로 넘겨준다
    a.vx -= j2 * nx; a.vy -= j2 * ny; b.vx += j2 * nx; b.vy += j2 * ny;
    hit = Math.max(hit, near);
  }
  return { hit, fell: caps.filter((c) => c.y < 0) };
}
/** 다 멈췄을 때의 모습. reach: 튕긴 뚜껑이 선을 넘었거나 다른 뚜껑을 쳤나 */
export function restCaps(caps, id) {
  let now = caps.map((c) => ({ ...c })), reach = false;
  while (now.some((c) => c.vx || c.vy)) {
    const { hit, fell } = slideCaps(now, 1 / 240), mine = now.find((c) => c.id === id);
    if (hit || !mine || mine.y < CURL.LINE) reach = true;
    if (fell.length) now = now.filter((c) => !fell.includes(c));
  }
  return { caps: now, reach };
}
/** 떨어진 사람 모두. 없으면 끝에서 가장 먼 사람 */
export function curlLosers(order, caps) {
  const fell = order.filter((id) => !caps.some((c) => c.id === id)).sort((a, b) => a - b);
  if (fell.length) return fell;
  const far = Math.max(...caps.map((c) => c.y));
  return caps.filter((c) => far - c.y < 0.05).map((c) => c.id).sort((a, b) => a - b);
}

// ---- 야바위 ----
export const SHELL_SPEED = { normal: 270, hard: 200, hell: 150 };
// 한 번에 일어나는 일의 비율: 두 쌍이 함께 / 세 잔이 돌기 / 바꾸는 척. 나머지는 한 쌍만 바꾼다
const SHELL_TRICKS = { normal: [0.35, 0.15, 0], hard: [0.4, 0.25, 0.1], hell: [0.4, 0.3, 0.15] };
/** 이번 판의 잔 수, 섞는 횟수, 한 번 섞는 시간(ms) */
export const shellRound = (round, level) => ({
  cups: level === 'hell' || round > 2 ? 5 : 4,
  times: Math.min(22, 9 + 2 * round),
  ms: Math.max(100, Math.round(SHELL_SPEED[level] * 0.9 ** (round - 1))),
  tricks: SHELL_TRICKS[level]
});
/** 섞는 순서. moves 는 [원래 자리, 옮길 자리] 들이고 fake 면 가다가 되돌아온다. 구슬(first)이 가만히 있으면 쉬우니 자주 움직이게 한다 */
export function shellPlan({ cups, times, tricks }, first) {
  const plan = [];
  let ball = first, last = '';
  while (plan.length < times) {
    const row = shuffle(Array.from({ length: cups }, (_, i) => i)), dice = Math.random(), [two, three, fake] = tricks;
    const [a, b, c, d] = row;
    const moves = dice < two ? [[a, b], [b, a], [c, d], [d, c]] : dice < two + three ? [[a, b], [b, c], [c, a]] : [[a, b], [b, a]];
    const step = { moves, fake: dice > 1 - fake }, now = moves.map((m) => m.join('>')).sort().join();
    if (now === last) continue; // 방금 한 것을 바로 되돌리지 않는다
    if (Math.random() < 0.6 && !moves.some((m) => m[0] === ball)) continue;
    plan.push(step); last = now;
    ball = shellEnd(ball, [step]);
  }
  return plan;
}
/** 처음에 slot 자리에 있던 것이 다 섞은 뒤 어느 자리에 있나 */
export const shellEnd = (slot, plan) => plan.reduce((s, { moves, fake }) => (fake ? s : moves.find((m) => m[0] === s)?.[1] ?? s), slot);


// ---- 몰래 고르는 게임 ----
/** 배신자: picks[i] 가 true 면 배신. 배신자가 allow 명까지면 협동한 사람이, 넘으면 배신자가 걸린다. 배신자가 없으면 걸린 사람도 없다 */
export function traitorLosers(picks, allow) {
  const bad = picks.filter(Boolean).length;
  return bad ? picks.flatMap((p, i) => (!!p === bad > allow ? [i] : [])) : [];
}
/** 나 혼자 숫자: 걸린 사람들. one 방식에서는 살아남은 한 사람(alive)도 알려 준다. 혼자 고른 사람이 없으면 모두 걸린다 */
export function aloneLosers(picks, mode) {
  const many = (p) => picks.filter((x) => x === p).length, all = picks.map((_, i) => i);
  if (mode === 'one') {
    const single = all.filter((i) => many(picks[i]) === 1).sort((a, b) => picks[a] - picks[b]), alive = single[0] ?? null;
    return { losers: all.filter((i) => i !== alive), alive };
  }
  const line = mode === 'most' ? Math.max(2, ...picks.map(many)) : 2;
  return { losers: all.filter((i) => many(picks[i]) >= line), alive: null };
}


// ---- 펭귄 얼음깨기 ----
export const ICE_NEED = 3;
/** 육각 얼음판. near 는 이웃 번호이고 -1 은 얼음판을 잡아 주는 바깥 틀 */
export function iceBoard(people) {
  const radius = people < 8 ? 3 : 4, cells = [];
  for (let r = -radius; r <= radius; r++) for (let q = -radius; q <= radius; q++) if (Math.abs(q + r) <= radius) cells.push([q, r]);
  const at = (q, r) => cells.findIndex(([a, b]) => a === q && b === r);
  const near = cells.map(([q, r]) => [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]].map(([a, b]) => at(q + a, r + b)));
  return { radius, cells, near, home: at(0, 0) };
}
export const iceHold = ({ near }, alive, i) => near[i].filter((j) => j < 0 || alive[j]).length;
/** i 를 깼을 때 차례로 떨어지는 얼음들. [[깬 것], [다음에 무너지는 것들], ...] */
export function breakIce(board, alive, i) {
  const now = [...alive], waves = [[i]];
  now[i] = false;
  for (;;) {
    const wave = now.flatMap((on, k) => (on && iceHold(board, now, k) < ICE_NEED ? [k] : []));
    if (!wave.length) return { alive: now, waves };
    wave.forEach((k) => { now[k] = false; });
    waves.push(wave);
  }
}

// ---- 전선 자르기 ----
export const WIRE_COLORS = [['빨간', '#ff4056'], ['노란', '#ffd23f'], ['초록', '#35d07f'], ['파란', '#3d9bff'], ['보라', '#b76bff'], ['하얀', '#f2f0ff']];
/** 전선들과 폭탄 선. 색과 무늬를 고르게 섞는다 */
export function makeWires(people) {
  const n = Math.min(18, Math.max(10, people * 2));
  const colors = shuffle(Array.from({ length: n }, (_, i) => i % WIRE_COLORS.length)), stripes = shuffle(Array.from({ length: n }, (_, i) => i % 2 === 0));
  return { wires: colors.map((color, i) => ({ color, stripe: stripes[i] })), bomb: Math.floor(Math.random() * n) };
}
/** 참인 단서 하나. 폭탄일 수 있는 선(left)이 조금씩 줄되 셋 아래로는 줄이지 않는다. 더 줄 단서가 없으면 null */
export function wireClue({ wires, bomb }, left) {
  const half = wires.length / 2, hints = [];
  WIRE_COLORS.forEach(([name], c) => hints.push([`${name} 선은 아니다`, (i) => wires[i].color !== c]));
  const yes = (a, b, test) => hints.push(test(bomb) ? [a, test] : [b, (i) => !test(i)]);
  yes('줄무늬 선이다', '줄무늬 선은 아니다', (i) => wires[i].stripe);
  yes('윗줄에 있다', '아랫줄에 있다', (i) => i < half);
  yes('번호가 짝수다', '번호가 홀수다', (i) => i % 2 === 1);
  for (let k = 3; k <= wires.length; k += 3) yes(`번호가 ${k}보다 크다`, `번호가 ${k} 이하다`, (i) => i + 1 > k);
  for (let k = 0; k < wires.length; k++) hints.push([`${k + 1}번 선은 아니다`, (i) => i !== k]);
  const fine = hints.filter(([, test]) => test(bomb)).map(([text, test]) => ({ text, left: left.filter(test) })).filter((h) => h.left.length >= 3 && h.left.length < left.length);
  const soft = fine.filter((h) => left.length - h.left.length <= Math.max(2, left.length / 3)), wide = soft.filter((h) => !/^\d/.test(h.text));
  const pool = wide.length ? wide : soft;
  return pool[Math.floor(Math.random() * pool.length)] || null;
}

// ---- 구슬 떨구기 ----
export const DROP = { WIDTH: 100, HEIGHT: 112 };
/** 칸이 너무 적으면 같은 벌칙을 되풀이해 여섯 칸 이상으로 만든다 */
export const dropSlots = (items) => (items.length ? Array.from({ length: items.length * Math.ceil(6 / items.length) }, (_, i) => items[i % items.length]) : []);
export function dropPins(slots) {
  const gap = DROP.WIDTH / slots, rows = Math.floor(86 / (gap * 0.88)), step = 86 / rows, pins = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c <= slots; c++) {
    const x = (c + (((rows - r) % 2) ? 0 : 0.5)) * gap;
    if (x <= DROP.WIDTH) pins.push([x, 16 + r * step]);
  }
  return { gap, pins, ball: Math.min(4, gap * 0.27), pin: Math.min(1.5, gap * 0.11) };
}
/** x 에서 떨어뜨린 구슬이 지나는 길(1/60초마다)과 들어간 칸 */
export function dropBall(slots, x, random = Math.random) {
  const { gap, pins, ball, pin } = dropPins(slots), { WIDTH, HEIGHT } = DROP, dt = 1 / 240, path = [], hits = [];
  let y = 4, vx = (random() - 0.5) * 6, vy = 0;
  for (let n = 0; n < 240 * 14; n++) {
    vy += 230 * dt; x += vx * dt; y += vy * dt;
    // 벽은 세게 튕겨 낸다. 안 그러면 벽과 핀 사이에 끼어 멈춘다
    const kick = Math.max(Math.abs(vx) * 0.6, 22 + random() * 26);
    if (x < ball) { x = ball; vx = kick; }
    if (x > WIDTH - ball) { x = WIDTH - ball; vx = -kick; }
    for (const [px, py] of pins) {
      const dx = x - px, dy = y - py, d = Math.hypot(dx, dy), min = ball + pin;
      if (d >= min || !d) continue;
      // 핀에 맞을 때마다 튀는 방향이 조금씩 흔들린다
      const a = Math.atan2(dy, dx) + (random() - 0.5) * 0.7, nx = Math.cos(a), ny = Math.sin(a), into = vx * nx + vy * ny;
      x = px + dx / d * min; y = py + dy / d * min;
      if (into < 0) { vx -= 1.5 * into * nx; vy -= 1.5 * into * ny; hits.push(path.length); }
    }
    if (n % 4 === 0) path.push([x, y]);
    if (y > HEIGHT - ball) break;
  }
  const slot = Math.min(slots - 1, Math.max(0, Math.floor(x / gap)));
  path.push([(slot + 0.5) * gap, HEIGHT - ball]);
  return { path, hits, slot };
}
