# 题库校审与重建

`curated-marxism.json` 是已合并人工修复的唯一正式维护基线。运行与打包使用 `data/marxism.json`；两者均保存在本工程内。

从项目根目录执行：

```powershell
npm run bank:build
npm test
```

当前基线共 2,514 道客观题，其中 2,475 道可判分、39 道待核对。内容维护必须同时核对质量统计、来源覆盖和发布说明；题目稳定 ID 用于保留用户笔记及进度，不应随意更改。

## 证据文件

- `提取报告.md`、`coverage.json`：最终收录范围、来源覆盖和未解决问题。
- `*_verified.json`、`*-verified.json`：人工对照原卷的题目转录；文件摘要列在 `data/marxism-manifest.json`。
- `*patch*.json`、`*correction*.json`：人工题文、选项与答案修复记录，已合并进正式基线，不能重复批量应用。
- `*audit*.json`、`review-*.json`：去重、替换及核对决策记录；历史记录中的旧题号、旧 ID 和当时统计保留用于追溯，最终结果以基线和 `data/` 统计为准。
- `*matches.json`：扫描副本及不同 PDF 版本之间的页码映射。

这些证据中的图片名、旧路径是当时核对过程的记录，不是构建输入。复核原图时使用 `data/source-catalog.json` 按原文件名定位 `data/sources/` 中的 PDF，再按记录的物理页码打开。所有运行需要的原卷已在该目录内。无需旧 OCR 截图、临时文本、Python 提取脚本或本工程以外的目录。

## 发布时复核

1. 只在本目录的正式基线修改题文、选项、答案或质量状态，并记录原卷证据。
2. 执行重建及检查，确认题目 ID、客观题型、选项和来源完整。
3. 同步 `data/marxism-quality.json`、来源覆盖和提取报告中的数量；更新内容版本与 `data/marxism-manifest.json` 的题库摘要。
4. 重新构建安装包并执行真实程序验收，生成 `delivery/` 交付资料。
