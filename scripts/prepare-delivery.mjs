import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
const app = path.resolve(import.meta.dirname, '..');
const out = path.join(app, 'delivery');
const read = file => JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
const bank = read(path.resolve(app, 'seed/questions.json'));
const marxism = read(path.join(app, 'data/marxism.json'));
bank.courses.push(...marxism.courses);
fs.mkdirSync(out, { recursive: true });
fs.copyFileSync(path.join(app, 'docs/validation-v'+read(path.join(app,'package.json')).version+'.json'), path.join(out, '软件验收记录.json'));
fs.writeFileSync(path.join(out, '整合题库.json'), JSON.stringify(bank, null, 2));
fs.copyFileSync(path.join(app, 'data/marxism.json'), path.join(out, '马原客观题库.json'));
for (const name of ['marxism-quality.json', 'source-coverage.json', 'source-catalog.json', 'marxism-manifest.json']) {
 fs.copyFileSync(path.join(app, 'data', name), path.join(out, name));
}
const pending = marxism.courses.flatMap(c => c.chapters.flatMap(ch => ch.questions.filter(q => q.needsReview).map(q => ({chapter: ch.name, ...q}))));
fs.writeFileSync(path.join(out, '马原待核对题目.json'), JSON.stringify(pending, null, 2));
for (const name of ['提取报告.md', 'coverage.json']) {
 const from = path.resolve(app, 'curation', name);
 if (fs.existsSync(from)) fs.copyFileSync(from, path.join(out, name));
}
fs.copyFileSync(path.resolve(app, 'study-plan/七天复习计划.md'), path.join(out, '七天复习计划.md'));
const files = [];
for (const dir of ['release', 'release-personal']) for (const name of (fs.existsSync(path.join(app, dir)) ? fs.readdirSync(path.join(app, dir)) : [])) {
 if (!name.endsWith('.exe') || !name.startsWith('StudyDesk-'+read(path.join(app, 'package.json')).version+'-')) continue;
 const file = path.join(app, dir, name);
 files.push({ file: `${dir}/${name}`, bytes: fs.statSync(file).size, sha256: crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex') });
}
const manifest = { generatedAt: new Date().toISOString(), version: read(path.join(app, 'package.json')).version,
 courses: bank.courses.map(c => ({ name: c.name, chapters: c.chapters.length, questions: c.chapters.reduce((n,ch) => n + ch.questions.length,0) })), packages: files };
fs.writeFileSync(path.join(out, '交付清单.json'), JSON.stringify(manifest, null, 2));
fs.writeFileSync(path.join(out, '使用说明.txt'), `知习 StudyDesk ${manifest.version}\n\n推荐本人使用 release-personal/StudyDesk-${manifest.version}-Setup.exe。首次运行继承旧程序的994条笔记、153条错题和28题未完成练习。已有本机数据优先保留。\n不需要旧个人记录时，选择 release/StudyDesk-${manifest.version}-Setup.exe。各目录的Portable.exe为免安装运行版。\n\n本次共${manifest.courses.reduce((n,c)=>n+c.questions,0)}题，含马原${manifest.courses.find(c=>c.name==='马克思主义基本原理').questions}题。马原只收客观题，${pending.length}题因来源冲突或无法可靠确认而保留待核对，默认不参加自动判分。\n来源、核验范围和剩余问题见提取报告.md；各来源出现次数不能直接相加作为去重后题量。\n\n原有章节、随机练习、错题、普通与AI笔记、图片笔记、知识学习、题库管理均保留；新增收藏、质量筛选、来源定位及备份恢复。核心学习功能离线可用，AI功能需自行配置服务。\n建议先在设置中导出完整备份，再进行题库编辑或数据恢复。\n\n七天复习计划.md按导论及七章安排客观题练习。主提纲在 study-plan/《马原》划重点 (2).pdf。\n\n软件采用TypeScript、React、Electron，无需安装Python。当前已验证Windows x64；macOS/Linux需另行构建验收。安装包未配置代码签名；商业出版前仍需内容授权及专业校审。维护说明和测试命令见README.md及docs。\n`);
console.log(JSON.stringify(manifest, null, 2));
