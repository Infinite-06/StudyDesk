import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const names = ['question_notes.json', 'wrong_records.json', 'test_progress.json'];
const missing = names.filter(name => !fs.existsSync(path.join(root, 'seed', name)));
if (missing.length) {
  console.error(`无法构建个人迁移包：seed/ 缺少 ${missing.join('、')}。`);
  console.error('这些文件属于个人学习记录，不随 Git 仓库上传。请在本机补齐自己的记录，或运行 npm run dist 构建干净版。');
  process.exit(1);
}
for (const name of names) {
  try {
    JSON.parse(fs.readFileSync(path.join(root, 'seed', name), 'utf8').replace(/^\uFEFF/, ''));
  } catch {
    console.error(`无法构建个人迁移包：seed/${name} 不是有效 JSON。请恢复有效记录，或运行 npm run dist。`);
    process.exit(1);
  }
}
console.log('个人迁移记录检查通过。');
