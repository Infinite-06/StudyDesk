import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.resolve(import.meta.dirname, '..');
const read = file => JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
const original = read(path.join(root, 'seed/questions.json'));
const flatten = bank => bank.courses.flatMap(course => course.chapters.flatMap(chapter => chapter.questions));
const originalQuestions = flatten(original);
assert.equal(originalQuestions.length, 2342);
assert.equal(new Set(originalQuestions.map(q => q.id)).size, originalQuestions.length);
const marxism = read(path.join(root, 'data/marxism.json'));
const questions = flatten(marxism);
const catalog=read(path.join(root,'data/source-catalog.json'));
const sourceNames=new Set(catalog.map(source=>source.file.replace(/\\/g,'/')));
assert.ok(questions.length > 0);
assert.equal(new Set(questions.map(q => q.id)).size, questions.length, '马原 ID 重复');
const problems = [];
for (const q of questions) {
  if (!['单选题', '多选题', '判断题', '填空题'].includes(q.type)) problems.push([q.id, '非客观题型']);
  if (!q.question?.trim()) problems.push([q.id, '空题干']);
  if (!q.source && !q.sources?.length) problems.push([q.id, '无来源']);
  if (q.sources?.some(s=>s.file.endsWith('.pdf')) && !q.sources.some(s=>sourceNames.has(s.file.replace(/\\/g,'/')))) problems.push([q.id,'PDF来源无法打开']);
  if (!q.needsReview && (!q.answer || (q.question.match(/[\p{L}\p{N}]/gu)||[]).length < 2)) problems.push([q.id, '可判分题缺答案或题干损坏']);
  if (!q.needsReview && q.type==='判断题' && !/^(√|×|正确|错误|对|错|true|false|1|0)$/i.test(String(q.answer))) problems.push([q.id, '判断答案编码不可判分']);
  if (!q.needsReview && /解题思路|更多大工|考核题库|标准答案|参考答案|全程导学|单项选择题|多项选择题|装订线|密封线/.test(q.question+JSON.stringify(q.options))) problems.push([q.id,'可判分题混入版面内容']);
  if (['单选题', '多选题'].includes(q.type)) {
    const keys = (q.options || []).map(o => o.key);
    if (keys.length < 2 || new Set(keys).size !== keys.length) problems.push([q.id, '选项数量或键异常']);
    if (q.answer && /^[A-Z]+$/.test(q.answer) && [...q.answer].some(a => !keys.includes(a))) problems.push([q.id, '答案引用不存在的选项']);
  }
}
console.log(JSON.stringify({originalQuestions: originalQuestions.length, marxismQuestions: questions.length, problems}, null, 2));
assert.equal(problems.length, 0, '题库结构检查失败');
const knowledge=read(path.join(root,'data/marxism-knowledge.json'));
const studyChapters=knowledge.courses.find(c=>c.name==='马克思主义基本原理')?.chapters;
assert.equal(studyChapters?.length,8,'马原讲义必须包含导论和七章');
const studyItems=studyChapters.flatMap(ch=>ch.sections.flatMap(s=>s.items));
assert.equal(studyItems.length,36);
for(const item of studyItems){
  assert.ok(item.title && item.body && item.remember.length,'讲义内容缺失');
  assert.ok(item.source_pages.length && item.source_pages.every(p=>p>=1&&p<=7),'讲义来源页码无效');
}
assert.ok(fs.existsSync(path.join(root,knowledge.source)),'讲义原始PDF缺失');
console.log('Marxism study outline: 8 chapters, 36 topics, source pages and PDF passed.');
