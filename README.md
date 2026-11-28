# 知习 StudyDesk

本地课程练习桌面软件。使用 TypeScript、React 和 Electron；最终用户无需安装 Python 或 Node.js。

当前随包题库内容、章节与题型统计见 [题库内容汇总.md](题库内容汇总.md)。可运行 `node scripts/build-bank-summary.mjs` 从实际数据重新生成。

1.1.0 新增“习近平新时代中国特色社会主义思想概论”：三份题库694次出现整理去重为442题（441可按原答案判分，1题原文缺字待核对）；2026知识要点包含导论及十七章、204个知识点。题库无可靠章节划分，保留综合题库；讲义独立按原目录分章。来源、版本和核验局限见 `curation/xigai/提取报告.md`、`curation/xigai/知识讲义整理报告.md`。正式题库维护运行 `node curation/xigai/rebuild.mjs`；讲义重建运行 `node scripts/build-xigai-knowledge.mjs`，均无需Python。新增课程会自动合并到已有本地学习数据。

1.0.1 补齐马原“知识学习”：导论及七章共36个主题，支持章节筛选、搜索、速记与原始PDF入口。内容依据工程内的《马原》划重点整理，原文及分组生成规则分别在 `curation/marxism-outline-source.txt`、`scripts/build-knowledge.mjs`；修改后执行 `npm run knowledge:build`。原提纲的概念笔误在页面中逐项标注订正。`npm run test:knowledge` 通过隔离用户目录运行桌面验收。

## 运行和维护

本目录就是完整、独立的工程根目录，克隆后不需要同级的旧程序、提取文件夹或其他复习资料目录。开发环境使用 Node.js 24，先执行 `npm ci` 安装锁定依赖。安装依赖后运行 `npm run dev` 可启动界面开发服务；桌面完整运行使用 `npm run build`、`npm start`。所有正式依赖版本由 package-lock.json 固定。

`npm test` 执行类型、判题、存储、迁移和题库结构检查。`node scripts/check-ui.mjs` 使用 Chrome 验证界面交互；`node scripts/check-visual.mjs` 以 1366×768 检查布局。浏览器测试模拟桌面接口，真实进程验收使用 `npm run test:electron`、`npm run test:packaged`。

`npm run dist` 从工程内的 `seed/`、`data/` 构建没有旧笔记和练习进度的 Windows 安装版及便携版，输出到 `release/`。`npm run dist:personal` 构建个人迁移包。个人包携带用户提供的旧笔记、错题与未完成练习，只供本人使用。两个版本在已有用户数据时均优先保留本地状态。个人包要求本机 `seed/` 中另有 `question_notes.json`、`wrong_records.json`、`test_progress.json`，这些个人文件不随 Git 上传；缺少时构建会在开始前给出明确提示，普通构建不受影响。

题库维护基线位于 `curation/curated-marxism.json`。运行 `npm run bank:build` 重建运行题库，再运行 `npm test` 检查。

运行 `npm run delivery` 在本工程的 `delivery/` 生成四课程整合 JSON、马原独立 JSON、核对报告和七天计划；若本机已经构建安装包，还会计算其 SHA256。未构建安装包时也可生成题库交付资料。

## 工程目录

| 目录 | 内容 |
|---|---|
| src/、electron/ | 界面与桌面主进程源码 |
| seed/ | 原三门课程题库、知识讲义及 DOCX；个人迁移记录仅本地保存 |
| data/ | 马原运行题库、原卷 PDF、来源索引和质量统计 |
| curation/ | 正式校审基线和核验、去重证据 |
| study-plan/ | 复习计划和推荐主提纲 |
| scripts/、docs/ | 构建、检查、交付脚本及维护文档 |
| release/、release-personal/、delivery/、qa/ | 本地生成的安装包、交付文件和测试数据，不提交 Git |

## 使用

选择课程和章节后开始章节练习，或改用随机练习指定题量。整组提交后查看结果；错题会保留，掌握后手动移出。普通笔记、AI解析、图片笔记和收藏都在题目下方。学习数据自动写入本机用户目录，设置中可导出与恢复备份。

默认练习只包含可判分题目；“待核对”用于保留答案缺失、原卷冲突或题文无法确认的内容。题目来源可展开查看原资料及物理页码。原始 PDF 包含主观题，但新增马原结构化题库只收客观题。不同来源的答案冲突不会被自动当作正确答案。

AI解析需要用户自行配置兼容接口并主动生成，其他核心功能可离线使用。API密钥仅在当前会话使用，不写入备份。自动生成的解析应与教材和原题核对。

## 详细资料

- docs/前端维护.md：界面、判题及功能迁移。
- docs/桌面维护与发布.md：本地存储、题库升级、安装与发布流程。
- docs/功能验收范围.md：迁移基准和验收边界。
- curation/README.md、curation/提取报告.md：正式维护入口、逐来源整理、去重、未解决问题。
- study-plan/：七天复习计划和主提纲。
- docs/validation-v1.0.0.json：本次 Windows 软件验收记录。

当前验证目标为 Windows x64。macOS 与 Linux 需要在对应平台构建和验收。商业发布前需完成内容授权、内容校审及自己的代码签名；本项目不把本地资料的持有视为出版授权。

版本 1.1.1 根据指定范围移除军事理论七个章节，共 205 题，军事理论现保留 448 题。三个原课程合计 2524 题。移除范围为综合题库08：补充单选题、综合题库09：补充多选题、综合题库10：其他题目、第一部分：中国国防、第三部分：中国周边安全环境、第四部分：中国武装力量、第五部分：新军事变革。原题留存在 curation/retired-military-chapters.json 供追溯。已有本地题库在加载时同步迁移，笔记、错题与历史保留。未完成练习只剔除被删除题及其答案，其余答案保留，受影响的练习回到第一页并重置为未提交，全部题目被移除时清空该练习。
