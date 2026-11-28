const { _electron: electron } = require("playwright");
const fs = require("fs/promises"),
  path = require("path"),
  assert = require("assert/strict");
(async () => {
  await fs.mkdir("qa", { recursive: true });
  const profile = await fs.mkdtemp(path.resolve("qa/knowledge-profile-"));
  const app = await electron.launch({
    args: process.env.STUDYDESK_EXECUTABLE ? [] : ["."],
    ...(process.env.STUDYDESK_EXECUTABLE
      ? { executablePath: path.resolve(process.env.STUDYDESK_EXECUTABLE) }
      : {}),
    env: { ...process.env, STUDYDESK_DATA_DIR: profile },
    timeout: 60000,
  });
  try {
    const page = await app.firstWindow();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.getByRole("heading", { name: "练习", exact: true }).waitFor();
    await page.getByRole("button", { name: "知识学习", exact: true }).click();
    assert.equal(await page.locator(".knowledge-topic").count(), 36);
    assert.equal(await page.getByLabel("题型", { exact: true }).count(), 0);
    assert.equal(await page.getByLabel("答案质量", { exact: true }).count(), 0);
    assert.equal(
      await page.getByLabel("章节", { exact: true }).locator("option").count(),
      9,
    );
    const chapters = [
      "导论",
      "第一章",
      "第二章",
      "第三章",
      "第四章",
      "第五章",
      "第六章",
      "第七章",
    ];
    for (const ch of chapters) {
      await page.getByLabel("章节", { exact: true }).selectOption(ch);
      assert(
        (await page.locator(".knowledge-topic").count()) > 0,
        ch + " missing",
      );
    }
    await page.getByLabel("章节", { exact: true }).selectOption("");
    await page.getByPlaceholder("搜索题目或知识点").fill("社会必要劳动时间");
    assert((await page.locator(".knowledge-topic").count()) > 0);
    await page.getByLabel("只看速记", { exact: true }).check();
    assert.equal(await page.locator(".knowledge-body").count(), 0);
    assert((await page.locator(".knowledge-recall").count()) > 0);
    await page.getByLabel("只看速记", { exact: true }).uncheck();
    await page.getByPlaceholder("搜索题目或知识点").fill("完全不存在的搜索词");
    assert(
      await page
        .getByRole("heading", { name: "没有找到匹配的知识点" })
        .isVisible(),
    );
    await page.getByPlaceholder("搜索题目或知识点").fill("");
    await page.getByLabel("章节", { exact: true }).selectOption("第一章");
    await page.screenshot({
      path: "qa/marxism-knowledge.png",
      fullPage: false,
    });
    await app.evaluate(({ shell }) => {
      shell.openPath = async (file) => {
        shell.studyResourceTestPath = file;
        return "";
      };
    });
    assert.equal(
      await page.evaluate(() =>
        window.desktop.openStudyResource("marxism-outline"),
      ),
      true,
    );
    await fs.access(
      await app.evaluate(({ shell }) => shell.studyResourceTestPath),
    );
    await assert.rejects(() =>
      page.evaluate(() => window.desktop.openStudyResource("../private")),
    );
    await page.getByLabel("课程", { exact: true }).selectOption("中国近现代史");
    assert((await page.locator(".knowledge-topic").count()) > 0);
    assert(
      await page
        .getByRole("button", { name: "下载完整 DOCX 提纲" })
        .isVisible(),
    );
    await page.getByLabel("课程", { exact: true }).selectOption("军事理论");
    const militaryChapters =
      require("../seed/knowledge_outlines.json").courses.find(
        (c) => c.name === "军事理论",
      ).chapters;
    assert.equal(
      await page.getByLabel("章节", { exact: true }).locator("option").count(),
      8,
    );
    const chapterLabels = await page
      .getByLabel("章节", { exact: true })
      .locator("option")
      .allTextContents();
    for (const retired of require("../dist-electron/retire-military")
      .retiredMilitaryChapters)
      assert(!chapterLabels.some((label) => label.includes(retired)));
    for (const chapter of militaryChapters) {
      await page.getByLabel("章节", { exact: true }).selectOption(chapter.name);
      assert((await page.locator(".knowledge-topic").count()) > 0);
    }
    const downloaded = path.resolve(profile, "military-outline.docx");
    await app.evaluate(({ dialog }, filePath) => {
      dialog.showSaveDialog = async () => ({ canceled: false, filePath });
    }, downloaded);
    assert.equal(await page.evaluate(() => window.desktop.exportOutline("军事理论_知识学习全覆盖版.docx")), true);
    assert.deepEqual(await fs.readFile(downloaded), await fs.readFile("seed/outlines/军事理论_知识学习.docx"));
    await page.screenshot({ path: "qa/military-knowledge-v1.1.2.png" });
    assert.deepEqual(errors, []);
    console.log(
      "PASS actual desktop knowledge: 8 chapters, 36 topics, filters, search/empty, quick, bundled PDF and rejected invalid path, original course retained.",
    );
  } finally {
    await app.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
