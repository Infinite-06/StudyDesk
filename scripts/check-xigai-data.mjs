import fs from 'node:fs';import assert from 'node:assert/strict';
const read=p=>JSON.parse(fs.readFileSync(new URL('../'+p,import.meta.url),'utf8').replace(/^\uFEFF/,''));
const bank=read('data/xigai.json'),catalog=read('data/xigai-catalog.json');
const names=new Set((Array.isArray(catalog)?catalog:catalog.sources).map(s=>s.file.replaceAll('\\','/')));
const all=bank.courses.flatMap(c=>c.chapters.flatMap(ch=>ch.questions));assert(all.length>0);assert.equal(new Set(all.map(q=>q.id)).size,all.length);
const oldIds=new Set(['data/marxism.json','seed/questions.json'].flatMap(p=>read(p).courses.flatMap(c=>c.chapters.flatMap(ch=>ch.questions.map(q=>q.id)))));
for(const q of all){assert(!oldIds.has(q.id),'旧课程ID冲突');assert(['单选题','多选题','判断题'].includes(q.type));assert(q.question?.trim());assert(q.sources?.length);assert(q.sources.some(s=>names.has(s.file.replaceAll('\\','/'))),'来源无法定位');if(!q.needsReview){assert(q.answer,'缺答案');assert(!/更多大工|DLUT0911|正确答案[：:]|参考答案[：:]/.test(q.question+JSON.stringify(q.options)),'广告或答案泄露');}if(q.type!=='判断题'){const keys=q.options.map(o=>o.key);assert(keys.length>=2);assert.equal(new Set(keys).size,keys.length);if(q.answer&&/^[A-Z]+$/.test(q.answer))for(const a of q.answer)assert(keys.includes(a),'答案引用无效选项');}}
const knowledge=read('data/xigai-knowledge.json');assert.equal(knowledge.courses[0].name,bank.courses[0].name);assert(knowledge.courses[0].chapters.length);for(const ch of knowledge.courses[0].chapters)for(const section of ch.sections)for(const item of section.items){assert(item.body);assert(item.source_pages.length);assert(item.source_pages.every(p=>p>=1&&p<=27));}
console.log(JSON.stringify({xigai:all.length,pending:all.filter(q=>q.needsReview).length,knowledgeChapters:knowledge.courses[0].chapters.length}));
