const { _electron: electron } = require("playwright");
const fs = require("node:fs/promises");
const path = require("node:path");
const assert = require("node:assert/strict");
const courseName = "习近平新时代中国特色社会主义思想概论";
(async () => {
  await fs.mkdir("qa", { recursive: true });
  const profile = await fs.mkdtemp(path.resolve("qa/xigai-profile-"));
  const executable = process.env.STUDYDESK_EXECUTABLE;
  const app = await electron.launch({
    args: executable ? [] : ["."],
    ...(executable ? { executablePath: path.resolve(executable) } : {}),
    env: { ...process.env, STUDYDESK_DATA_DIR: profile },
    timeout: 60000,
  });
  try {
    const page = await app.firstWindow();
    page.on("dialog", dialog => dialog.accept());
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.getByRole("heading", { name: "练习", exact: true }).waitFor();
    const loaded = await page.evaluate(() => window.desktop.load());
    assert.equal(loaded.bank.courses.length, 5);
    for (const name of [
      "人工智能概论",
      "中国近现代史",
      "军事理论",
      "马克思主义基本原理",
      courseName,
    ])
      assert(
        loaded.bank.courses.some((c) => c.name === name),
        name,
      );
    const bank = loaded.bank.courses.find((c) => c.name === courseName);
    assert(bank.chapters.length > 0);
    assert(bank.chapters.some((ch) => ch.questions.length > 0));
    const knowledge = loaded.outlines.courses.find(
      (c) => c.name === courseName,
    );
    assert(knowledge && knowledge.chapters.length === 18);
    const reset = page.getByRole("button", {name:"重新选题",exact:true});
    if (await reset.count()) await reset.click();
    await page.getByLabel("课程", { exact: true }).selectOption(courseName);
    const questionChapters = await page
      .getByLabel("章节", { exact: true })
      .locator("option")
      .allTextContents();
    for (const chapter of bank.chapters)
      assert(questionChapters.some((label) => label.includes(chapter.name)));
    await page
      .getByLabel("章节", { exact: true })
      .selectOption(bank.chapters[0].name);
    await page.getByRole("button", { name: "开始练习 →", exact: true }).click();
    await page.locator(".question input").first().check();
    assert(await page.locator(".question input").first().isChecked());
    await page.getByRole("button", { name: "知识学习", exact: true }).click();
    await page.getByLabel("课程", { exact: true }).selectOption(courseName);
    for (const chapter of knowledge.chapters) {
      await page.getByLabel("章节", { exact: true }).selectOption(chapter.name);
      assert(
        (await page.locator(".knowledge-topic").count()) > 0,
        chapter.name,
      );
    }
    await page.getByLabel("章节", { exact: true }).selectOption("");
    await page.getByPlaceholder("搜索题目或知识点").fill("习近平");
    assert((await page.locator(".knowledge-topic").count()) > 0);
    await page
      .getByPlaceholder("搜索题目或知识点")
      .fill("完全不存在的习概检索字符串");
    assert(
      await page
        .getByRole("heading", { name: "没有找到匹配的知识点" })
        .isVisible(),
    );
    await page.getByPlaceholder("搜索题目或知识点").fill("");
    await app.evaluate(({ shell }) => {
      shell.openPath = async (file) => {
        shell.studyResourceTestPath = file;
        return "";
      };
    });
    assert.equal(
      await page.evaluate(() =>
        window.desktop.openStudyResource("xigai-outline"),
      ),
      true,
    );
    const resource = await app.evaluate(
      ({ shell }) => shell.studyResourceTestPath,
    );
    assert.equal(path.basename(resource), "xigai-2026.pdf");
    await fs.access(resource);
    for (const bad of ["../private", "constructor", "__proto__"])
      await assert.rejects(() =>
        page.evaluate((value) => window.desktop.openStudyResource(value), bad),
      );
    await page.screenshot({ path: "qa/xigai-knowledge.png", fullPage: false });
    await page.getByRole("button", { name: "练习", exact: true }).click();
    assert(await page.locator(".question input").first().isChecked());
    assert.deepEqual(errors, []);
    console.log(
      "PASS xigai desktop: five courses, question chapters, 18 knowledge chapters, search/empty state, PDF allowlist.",
    );
  } finally {
    await app.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
