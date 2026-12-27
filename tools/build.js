// 사용법: node tools/build.js <수도권.json> <지방.json> <그림 폴더>
// 역 자료를 js/lines.js 로 만들고, 그림을 img/ 로 복사한다.
const fs = require('fs');
const path = require('path');
const [metroFile, localFile, imgDir] = process.argv.slice(2);
const root = path.join(__dirname, '..');
const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));

const group = (name) => /^[1-9]호선$/.test(name) ? '서울' : name.startsWith('인천') ? '인천'
  : ['우이신설선', '신림선', '김포골드라인', '의정부경전철', '용인에버라인'].includes(name) ? '경전철' : '광역철도';

const lines = [...read(metroFile), ...read(localFile)].map((l) => {
  const list = l.list.trim().split(/\s+/);
  if (l.name === '경의중앙선' && !list.includes('운천')) list.splice(list.indexOf('도라산') + 1, 0, '운천');
  return { name: l.name, color: l.color, group: l.region || group(l.name), list };
});
fs.mkdirSync(path.join(root, 'js'), { recursive: true });
fs.writeFileSync(path.join(root, 'js/lines.js'),
  'export const LINES = [\n' + lines.map((l) => JSON.stringify(l)).join(',\n') + '\n];\n');

fs.mkdirSync(path.join(root, 'img'), { recursive: true });
for (const f of fs.readdirSync(imgDir)) fs.copyFileSync(path.join(imgDir, f), path.join(root, 'img', f));
console.log(lines.length + '개 노선, 그림 ' + fs.readdirSync(path.join(root, 'img')).length + '장');
