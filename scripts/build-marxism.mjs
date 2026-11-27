import { readFile, writeFile, rename } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const input = new URL('../curation/curated-marxism.json', import.meta.url);
const output = new URL('../data/marxism.json', import.meta.url);
const bank = JSON.parse(await readFile(input, 'utf8'));
const ids = new Set();
let count = 0;
for (const course of bank.courses) {
  for (const chapter of course.chapters) {
    for (const question of chapter.questions) {
      if (!question.id || ids.has(question.id)) throw new Error('Duplicate or absent question ID');
      ids.add(question.id);
      if (!['单选题', '多选题', '判断题'].includes(question.type)) throw new Error('Unsupported objective type');
      const keys = question.options.map(option => option.key);
      if (question.type !== '判断题' && (keys.length < 2 || new Set(keys).size !== keys.length)) throw new Error('Invalid options: ' + question.id);
      if (question.type !== '判断题' && [...question.answer].some(key => !keys.includes(key))) throw new Error('Invalid answer: ' + question.id);
      if (!question.sources?.length) throw new Error('Missing provenance: ' + question.id);
      question.course = course.name;
      question.chapter = chapter.name;
      count++;
    }
  }
}
const content = JSON.stringify(bank, null, 2);
const temporary = fileURLToPath(output) + '.tmp';
await writeFile(temporary, content, 'utf8');
await rename(temporary, fileURLToPath(output));
console.log(JSON.stringify({ questionCount: count, sha256: createHash('sha256').update(content).digest('hex') }));
