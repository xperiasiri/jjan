// 사용법: node tools/release.js 1.1.0 "손가락 뽑기 추가"
const fs = require('fs');
const path = require('path');
const [version, note = ''] = process.argv.slice(2);
if (!/^\d+\.\d+\.\d+$/.test(version || '')) throw new Error('버전은 1.2.3 형식으로 적어 주세요.');
const root = path.join(__dirname, '..');
const sw = path.join(root, 'sw.js');
fs.writeFileSync(sw, fs.readFileSync(sw, 'utf8').replace(/const VERSION = '[^']*';/, `const VERSION = '${version}';`));
const own = path.join(root, 'js/version.js');
fs.writeFileSync(own, fs.readFileSync(own, 'utf8').replace(/VERSION = '[^']*'/, `VERSION = '${version}'`));
fs.writeFileSync(path.join(root, 'version.json'), JSON.stringify({ version, note }) + '\n');
console.log(version + ' 준비 완료. 커밋하고 push 하면 휴대폰에 업데이트 버튼이 떠요.');
