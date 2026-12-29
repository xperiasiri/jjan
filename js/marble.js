// 주루마블의 칸, 카드, 자리 계산. 화면은 js/games/marble.js
export const SIZE = 20;
/** 술의 양: [적게, 보통, 많이] */
export const LEVELS = { weak: ['약하게', ['한 모금', '반 잔', '한 잔']], normal: ['보통', ['반 잔', '한 잔', '원샷']], strong: ['세게', ['한 잔', '원샷', '두 잔']] };

/**
 * kind: self(걸린 사람이 마심) other(남이나 다 같이 마심) rest(안 마심) key wheel again back travel island store
 * icon 은 img/marbleicons.jpg 의 칸 번호(가로 4 × 세로 4). name 이 숫자면 술의 양이다
 */
const BOARD = [
  ['출발', 0, 'rest', '쉬어 가는 칸이에요.'],
  [1, 1, 'self', '걸린 사람이 마셔요!'],
  ['황금열쇠', 9, 'key', ''],
  ['왼쪽 사람', 4, 'other', '왼쪽 사람이 @ 마셔요!'],
  ['물 마시기', 1, 'rest', '시원하게 물 한 잔! 술은 쉬어요.'],
  ['무인도', 14, 'island', '다음 차례를 한 번 쉬어요.'],
  [0, 2, 'self', '걸린 사람이 마셔요!'],
  ['한 명 지목', 7, 'other', '한 명을 골라 @ 마시게 하세요!'],
  ['뒤로 세 칸', 12, 'back', '세 칸 뒤로 돌아가요.'],
  ['다 같이 건배', 6, 'other', '모두 함께 건배!'],
  ['술 창고', 15, 'store', ''],
  ['오른쪽 사람', 5, 'other', '오른쪽 사람이 @ 마셔요!'],
  ['황금열쇠', 9, 'key', ''],
  ['벌칙 룰렛', 10, 'wheel', '벌칙 룰렛을 돌리세요!'],
  ['러브샷', 8, 'other', '한 명을 골라 둘이 러브샷!'],
  ['세계 여행', 13, 'travel', '가고 싶은 칸을 판에서 누르세요!'],
  ['휴, 통과', 0, 'rest', '아무 일도 없어요.'],
  ['나 빼고 다', 6, 'other', '나만 빼고 모두 @ 마셔요!'],
  ['한 번 더', 11, 'again', '주사위를 한 번 더 굴려요!'],
  [2, 3, 'self', '걸린 사람이 마셔요!']
];
/** 내용을 마음대로 바꿔도 되는 칸 */
export const editable = (i) => i > 0 && ['self', 'other', 'rest'].includes(BOARD[i][2]);

export function squares(level = 'normal', custom = {}) {
  const amounts = LEVELS[level][1];
  return BOARD.map(([name, icon, kind, text], i) => (editable(i) && custom[i]
    ? { name: custom[i], icon, kind: 'other', text: '', custom: true }
    : { name: typeof name === 'number' ? amounts[name] : name, icon, kind, text: text.replace('@', amounts[1]) }));
}

/** 황금열쇠. act: 카드가 하는 일(없으면 글대로 하면 된다), drink: 누가 마시는 카드인가 */
export const CARDS = [
  { name: '흑기사 쿠폰', text: '벌칙에 걸렸을 때 다른 사람이 대신 마시게 할 수 있어요.', act: 'knight' },
  { name: '방패 쿠폰', text: '벌칙에 걸렸을 때 한 번 막을 수 있어요.', act: 'shield' },
  { name: '두 배 저주', text: '다음에 내가 걸리는 벌칙은 두 배!', act: 'double' },
  { name: '자리 바꾸기', text: '다음 차례 사람과 말의 자리를 바꿔요.', act: 'swap' },
  { name: '출발로!', text: '출발 칸으로 가서 한 바퀴 보너스를 받아요.', act: 'start' },
  { name: '무인도 직행', text: '무인도로 끌려가요.', act: 'island' },
  { name: '술 창고 직행', text: '술 창고로 바로 가요.', act: 'store' },
  { name: '앞으로 세 칸', text: '세 칸 더 가요.', act: 'ahead' },
  { name: '뒤로 두 칸', text: '두 칸 돌아가요.', act: 'behind' },
  { name: '행운의 건배', text: '다 같이 건배!', drink: true },
  { name: '목마른 사람', text: '제일 안 취한 사람이 한 모금! 다 같이 골라 주세요.', drink: true },
  { name: '한 번 더', text: '주사위를 한 번 더 굴려요.', act: 'again' },
  { name: '창고 채우기', text: '술 창고에 세 모금이 더 쌓여요.', act: 'fill' },
  { name: '존댓말 모드', text: '내 차례가 다시 올 때까지 모두에게 존댓말! 어기면 한 모금.' },
  { name: '물 배달', text: '한 명을 골라 물 한 잔을 챙겨 주세요.' }
];

/** 칸이 놓이는 자리 [가로, 세로] (0~5). 왼쪽 아래에서 출발해 시계 방향으로 돈다 */
export function cellAt(i) {
  const side = Math.floor(i / 5), n = i % 5;
  return [[0, 5 - n], [n, 0], [5, n], [5 - n, 5]][side];
}
/** 앞으로 steps 칸 갈 때 지나는 칸들과, 출발을 지났는지 */
export function walk(from, steps) {
  const path = Array.from({ length: Math.abs(steps) }, (_, i) => (from + Math.sign(steps) * (i + 1) + SIZE) % SIZE);
  return { path, lap: steps > 0 && from + steps >= SIZE };
}
