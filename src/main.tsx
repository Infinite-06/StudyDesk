import { BookOpen, PenLine, Bookmark, Settings, Library, ListChecks, Database, ChevronRight } from "lucide-react";
import { SettingsPage } from "./pages/SettingsPage";
import { KnowledgePage } from "./pages/KnowledgePage";
import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";
declare global {
  interface Window {
    desktop: any;
  }
}
type Q = Question;
const api = window.desktop;
import { QuestionCard } from "./components/QuestionCard";
import { validateBank, mergeBanks } from "./domain/bank";
import type { Question } from "./types";
import { flatten, judge } from "./questions";
function App() {
  const [quality, setQuality] = useState("可判分");
  const [state, setState] = useState<any>(null),
    [outlines, setOutlines] = useState<any>({ courses: [] }),
    [catalog, setCatalog] = useState<any[]>([]),
    [view, setView] = useState("练习"),
    [course, setCourse] = useState(""),
    [chapter, setChapter] = useState(""),
    [type, setType] = useState(""),
    [search, setSearch] = useState(""),
    [mode, setMode] = useState("章节练习"),
    [count, setCount] = useState(20),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [quick, setQuick] = useState(false),
    [key, setKey] = useState(""),
    [newCourse, setNewCourse] = useState(""),
    [newChapter, setNewChapter] = useState(""),
    [newType, setNewType] = useState("单选题"),
    [newQuestion, setNewQuestion] = useState(""),
    [newOptions, setNewOptions] = useState(""),
    [newAnswer, setNewAnswer] = useState(""),
    [pendingImport, setPendingImport] = useState<ReturnType<
      typeof mergeBanks
    > | null>(null);
  useEffect(() => {
    api
      .load()
      .then((d: any) => {
        if (d.recovered)
          setMessage("主数据读取异常，已从最近一次备份恢复。请核对练习进度。");
        setOutlines(d.outlines);
        setCatalog(
          Array.isArray(d.catalog) ? d.catalog : d.catalog?.sources || [],
        );
        const initial = d.state || {};
        const available = (initial.bank || d.bank).courses || [];
        setCourse(available.find((c: any) => c.name === "马克思主义基本原理")?.name || available[0]?.name || "");
        setState({
          bank: d.bank,
          notes: d.legacy?.notes || {},
          wrong: d.legacy?.wrong || {},
          progress: d.legacy?.progress || null,
          favorites: {},
          history: [],
          settings: {
            baseUrl: "https://api.deepseek.com",
            model: "deepseek-chat",
          },
          ...initial,
        });
      })
      .catch((e: any) => setMessage(String(e)));
  }, []);
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [state?.progress?.current_page, view]);
  useEffect(() => {
    if (!state) return;
    api.save(state).catch((e: any) => setMessage("保存失败 " + e.message));
  }, [state]);
  const update = (patch: any) => setState((s: any) => ({ ...s, ...patch }));
  async function action(fn: () => Promise<any>) {
    setBusy(true);
    try {
      await fn();
    } catch (e: any) {
      setMessage(e.message || String(e));
    } finally {
      setBusy(false);
    }
  }
  const all = useMemo(() => flatten(state?.bank), [state?.bank]);
  if (!state)
    return (
      <main className="loading" role="status">
        <h1>知习</h1>
        <p>{message || "正在打开本地题库…"}</p>
        {message && <button onClick={() => location.reload()}>重新加载</button>}
      </main>
    );
  const courses = state.bank.courses || [],
    chapters = (view === "知识学习"
      ? (outlines.courses || []).find((c: any) => c.name === course)?.chapters
      : courses.find((c: any) => c.name === course)?.chapters) || [];
  const filtered = all.filter(
    (q) =>
      (!course || q.course === course) &&
      (!chapter || q.chapter === chapter) &&
      (!type || q.type === type) &&
      (quality === "全部" ||
        (quality === "可判分"
          ? judge(q, q.answer) !== null
          : judge(q, q.answer) === null)) &&
      (!search || JSON.stringify(q).includes(search)),
  );
  const wrong = filtered.filter((q) => state.wrong[q.id]),
    pool =
      view === "错题集"
        ? wrong
        : view === "收藏"
          ? filtered.filter((q) => state.favorites[q.id])
          : filtered;
  const progress = state.progress?.question_ids?.length ? state.progress : null;
  const questions = progress
    ? progress.question_ids
        .map((id: string) => all.find((q) => q.id === id))
        .filter(Boolean)
    : [];
  const page = progress?.current_page || 0,
    size = progress?.page_size || 10,
    answers = progress?.answers || {};
  function start(list: Q[]) {
    if (!list.length) {
      setMessage("当前筛选没有题目");
      return;
    }
    update({
      progress: {
        question_ids: list.map((q) => q.id),
        answers: {},
        current_page: 0,
        page_size: size,
        mode,
        created_at: new Date().toISOString(),
      },
    });
    setView("练习");
  }
  function submit() {
    const records = { ...state.wrong };
    let correct = 0,
      graded = 0;
    questions.forEach((q: Q) => {
      const result = judge(q, answers[q.id]);
      if (result !== null) {
        graded++;
        if (result) {
          correct++;
          if (records[q.id])
            records[q.id] = {
              ...records[q.id],
              correct_count: (records[q.id].correct_count || 0) + 1,
              last_correct_time: new Date().toISOString(),
            };
        } else
          records[q.id] = {
            ...q,
            ...records[q.id],
            wrong_count: (records[q.id]?.wrong_count || 0) + 1,
            last_wrong_time: new Date().toISOString(),
          };
      }
    });
    update({
      wrong: records,
      progress: { ...progress, submitted: true },
      history: [
        {
          date: new Date().toISOString(),
          correct,
          graded,
          total: questions.length,
        },
        ...state.history,
      ].slice(0, 200),
    });
  }
  function note(q: Q, patch: any) {
    setState((s: any) => ({
      ...s,
      notes: { ...s.notes, [q.id]: { ...s.notes[q.id], ...patch } },
    }));
  }
  async function generate(q: Q) {
    const result = await api.ai({
      ...state.settings,
      key,
      prompt:
        "请用180字以内解释此题，若答案可能有误请指出。题目：" +
        q.question +
        " 选项：" +
        JSON.stringify(q.options) +
        " 参考答案：" +
        q.answer,
    });
    note(q, { ai_text: typeof result === "string" ? result : result.text });
  }
  function changeBank(bank: any) {
    const ids = new Set(flatten(bank).map((q) => q.id));
    const keep = (records: any) =>
      Object.fromEntries(Object.entries(records).filter(([id]) => ids.has(id)));
    update({
      bank,
      previousSnapshot: {
        bank: state.bank,
        notes: state.notes,
        wrong: state.wrong,
        favorites: state.favorites,
        progress: state.progress,
      },
      notes: keep(state.notes),
      wrong: keep(state.wrong),
      favorites: keep(state.favorites),
      progress: state.progress?.question_ids.some((id: string) => !ids.has(id))
        ? null
        : state.progress,
    });
  }
  function removeWrong(ids: string[]) {
    const records = { ...state.wrong };
    ids.forEach((id) => delete records[id]);
    update({ wrong: records });
  }
  function card(q: Q, index: number, testing = false) {
    return (
      <QuestionCard
        key={q.id}
        {...{
          q,
          index,
          testing,
          state,
          update,
          progress,
          answers,
          note,
          action,
          generate,
          busy,
          catalog,
          removeWrong,
          api,
        }}
      />
    );
  }
  return (
    <div className="app">
      <aside>
        <div className="brand">
          <BookOpen size={26} strokeWidth={1.8} /> 知习<span>课程练习工作台</span>
        </div>
        <nav>
          {["练习", "错题集", "收藏", "知识学习", "题库管理", "设置"].map(
            (v) => (
              <button
                className={view === v ? "active" : ""}
                key={v}
                onClick={() => {
                  setView(v);
                  if (v === "知识学习" && !(outlines.courses || []).find((c: any) => c.name === course)?.chapters.some((ch: any) => ch.name === chapter)) setChapter("");
                }}
              >
                {React.createElement(({练习: PenLine, 错题集: ListChecks, 收藏: Bookmark, 知识学习: Library, 题库管理: Database, 设置: Settings} as any)[v], {size: 18, strokeWidth: 1.7})}<span>{v}</span>
              </button>
            ),
          )}
        </nav>
        <div className="offline">
          ● 本地保存
          <br />
          <small>学习进度随时继续</small>
        </div>
      </aside>
      <main>
        <header>
          <div>
            <p className="eyebrow">个人学习工作台 / {view}</p>
            <h1>{view}</h1>
          </div>
          <span className="pill">
            {courses.length} 门课程 · {all.length.toLocaleString()} 道题
          </span>
        </header>
        {message && (
          <div role="alert" className="notice" onClick={() => setMessage("")}>
            {message}　×
          </div>
        )}
        {view !== "设置" && !(view === "练习" && progress) && (
          <div className="filters">
            <select
              aria-label="课程"
              value={course}
              onChange={(e) => {
                setCourse(e.target.value);
                setChapter("");
              }}
            >
              <option value="">全部课程</option>
              {courses.map((c: any) => (
                <option key={c.name}>{c.name}</option>
              ))}
            </select>
            <select
              aria-label="章节"
              value={chapter}
              onChange={(e) => setChapter(e.target.value)}
            >
              <option value="">全部章节</option>
              {chapters.map((c: any) => (
                <option key={c.name}>{c.name}</option>
              ))}
            </select>
            {view !== "知识学习" && <><select
              aria-label="题型"
              value={type}
              onChange={(e) => setType(e.target.value)}
            >
              <option value="">全部题型</option>
              {["单选题", "多选题", "判断题", "填空题", "综合题"].map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
            <select
              aria-label="答案质量"
              value={quality}
              onChange={(e) => setQuality(e.target.value)}
            >
              {["可判分", "全部", "待核对"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select></>}
            <input
              placeholder="搜索题目或知识点"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        )}
        {view === "练习" && !progress && (
          <div className="practice-workspace">
            <div className="course-directory"><div className="section-caption">课程目录 <small>{courses.length} 门课程</small></div><div className="course-grid">
              {courses.map((c: any) => (
                <button
                  className={
                    "course-card " + (course === c.name ? "chosen" : "")
                  }
                  key={c.name}
                  onClick={() => {
                    setCourse(c.name);
                    setChapter("");
                  }}
                >
                  <span>{c.name}</span>
                  <small>
                    {c.chapters.length} 章 ·{" "}
                    {c.chapters.reduce(
                      (n: number, ch: any) => n + ch.questions.length,
                      0,
                    )}{" "}
                    题
                  </small>
                  <ChevronRight size={16} />
                </button>
              ))}
            </div>
            </div><div className="chapter-workspace">
            {!course && <div className="workspace-empty"><Library size={36} strokeWidth={1.3}/><h2>选择课程，查看章节</h2><p>从左侧目录选择课程，再选择需要练习的章节。</p><small>也可以使用下方随机练习，跨章节抽题。</small></div>}
            {course && (
              <section className="chapter-section">
                <h3>选择章节</h3>
                <div className="chapter-grid">
                  {chapters.map((ch: any) => (
                    <button
                      key={ch.name}
                      className={chapter === ch.name ? "chosen" : ""}
                      onClick={() => setChapter(ch.name)}
                    >
                      <strong>{ch.name}</strong>
                      <small>
                        {Object.entries(
                          ch.questions.reduce(
                            (r: Record<string, number>, q: Q) => ({
                              ...r,
                              [q.type]: (r[q.type] || 0) + 1,
                            }),
                            {},
                          ),
                        )
                          .map(([k, v]) => k + " " + v)
                          .join(" · ")}
                      </small>
                    </button>
                  ))}
                </div>
              </section>
            )}
            </div>
            <section className="practice-launch">
              <div className="launch-title"><strong>练习设置</strong><small>当前范围 {filtered.length.toLocaleString()} 题</small></div>

              {mode === "章节练习" && (!course || !chapter) && (
                <p className="muted">
                  选择一门课程及章节后开始，或切换随机练习。
                </p>
              )}
              <div className="row">
                <select value={mode} onChange={(e) => setMode(e.target.value)}>
                  {["章节练习", "随机练习", "错题回顾"].map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
                {mode === "随机练习" && (
                  <label>
                    随机题数{" "}
                    <input
                      type="number"
                      min="1"
                      max={filtered.length || 1}
                      value={count}
                      onChange={(e) =>
                        setCount(Math.max(1, Number(e.target.value)))
                      }
                    />
                  </label>
                )}
                <button
                  className="primary"
                  disabled={mode === "章节练习" && (!course || !chapter)}
                  onClick={() => {
                    let list = mode === "错题回顾" ? wrong : filtered;
                    if (mode === "随机练习") {
                      list = [...list];
                      for (let i = list.length - 1; i > 0; i--) {
                        const j = Math.floor(Math.random() * (i + 1));
                        [list[i], list[j]] = [list[j], list[i]];
                      }
                      list = list.slice(0, count);
                    }
                    start(list);
                  }}
                >
                  开始练习 →
                </button>
              </div>
            </section>
            <div className="stats">
              <section>
                <b>{Object.keys(state.wrong).length}</b>待巩固错题
              </section>
              <section>
                <b>{state.history.length}</b>已完成练习
              </section>
              <section>
                <b>{Object.values(state.favorites).filter(Boolean).length}</b>
                收藏题目
              </section>
            </div>
          </div>
        )}
        {view === "练习" && progress && (
          <>
            <div className="toolbar sticky-toolbar">
              <span>
                {questions[0]?.course} / {Array.from(new Set(questions.map((q: Q) => q.chapter))).length === 1 ? questions[0]?.chapter : "跨章节"} · {progress.mode} · 已答 {Object.keys(answers).length} /{" "}
                {questions.length}
                {progress.submitted ? " · 已提交" : ""}
              </span>
              <select
                value={size}
                onChange={(e) =>
                  update({
                    progress: {
                      ...progress,
                      page_size: Number(e.target.value),
                      current_page: 0,
                    },
                  })
                }
              >
                {[10, 20, 30, 50, 100].map((n) => (
                  <option value={n} key={n}>
                    每页 {n} 题
                  </option>
                ))}
              </select>
              <button
                onClick={() =>
                  action(async () => {
                    await api.save(state);
                    setMessage("进度已保存");
                  })
                }
              >
                保存进度
              </button>
              <button
                onClick={() => {
                  if (confirm("结束当前练习并重新选题？"))
                    update({ progress: null });
                }}
              >
                重新选题
              </button>
            </div>
            {progress.submitted && (
              <div className="hero">
                <h2>练习完成</h2>
                <p>
                  答对{" "}
                  {
                    questions.filter((q: Q) => judge(q, answers[q.id]) === true)
                      .length
                  }{" "}
                  / 可判分{" "}
                  {
                    questions.filter((q: Q) => judge(q, answers[q.id]) !== null)
                      .length
                  }{" "}
                  题 · 待核对{" "}
                  {
                    questions.filter((q: Q) => judge(q, answers[q.id]) === null)
                      .length
                  }{" "}
                  题
                </p>
              </div>
            )}
            <details className="navigation panel">
              <summary>答题导航 · 点击题号跳转 · 已答题显示蓝色</summary>
              <div className="toolbar">
                <label>
                  跳至第{" "}
                  <input
                    type="number"
                    min="1"
                    max={questions.length}
                    placeholder="题号"
                    onChange={(e) => {
                      const index = Number(e.target.value) - 1;
                      if (index >= 0 && index < questions.length)
                        update({
                          progress: {
                            ...progress,
                            current_page: Math.floor(index / size),
                          },
                        });
                    }}
                  />{" "}
                  题
                </label>
                <button
                  onClick={() => {
                    const index = questions.findIndex(
                      (q: Q) =>
                        !answers[q.id] ||
                        (Array.isArray(answers[q.id]) && !answers[q.id].length),
                    );
                    if (index < 0) setMessage("全部题目已填写");
                    else
                      update({
                        progress: {
                          ...progress,
                          current_page: Math.floor(index / size),
                        },
                      });
                  }}
                >
                  定位首道未答
                </button>
              </div>
              <div className="answer-grid">
                {questions
                  .slice(page * size, (page + 1) * size)
                  .map((q: Q, i: number) => (
                    <button
                      key={q.id}
                      className={
                        answers[q.id] &&
                        (!Array.isArray(answers[q.id]) || answers[q.id].length)
                          ? "done"
                          : ""
                      }
                      onClick={() =>
                        document
                          .getElementById("question-" + q.id)
                          ?.scrollIntoView({
                            behavior: "smooth",
                            block: "start",
                          })
                      }
                    >
                      {page * size + i + 1}
                    </button>
                  ))}
              </div>
            </details>
            {questions
              .slice(page * size, (page + 1) * size)
              .map((q: Q, i: number) => card(q, page * size + i, true))}
            <div className="toolbar">
              <button
                disabled={!page}
                onClick={() =>
                  update({ progress: { ...progress, current_page: page - 1 } })
                }
              >
                上一页
              </button>
              <span>
                {page + 1} / {Math.max(1, Math.ceil(questions.length / size))}
              </span>
              <button
                disabled={(page + 1) * size >= questions.length}
                onClick={() =>
                  update({ progress: { ...progress, current_page: page + 1 } })
                }
              >
                下一页
              </button>
              <button
                disabled={busy}
                onClick={() =>
                  action(async () => {
                    for (const q of questions)
                      if (!state.notes[q.id]?.ai_text) await generate(q);
                  })
                }
              >
                一键 AI 笔记
              </button>
              <button
                className="primary"
                disabled={progress.submitted}
                onClick={() => {
                  if (
                    Object.keys(answers).length >= questions.length ||
                    confirm("还有题目未作答，确定提交整套练习？")
                  )
                    submit();
                }}
              >
                提交整套练习
              </button>
            </div>
          </>
        )}
        {["错题集", "收藏"].includes(view) && (
          <>
            <div className="toolbar">
              <span>筛选结果 {pool.length} 题</span>
              <button className="primary" onClick={() => start(pool)}>
                练习当前筛选
              </button>
              {view === "错题集" && (
                <>
                  <button
                    onClick={() => {
                      if (confirm("移除当前筛选的全部错题？"))
                        removeWrong(pool.map((q) => q.id));
                    }}
                  >
                    移除当前筛选
                  </button>
                  <button
                    onClick={() =>
                      action(() =>
                        api.exportJson(state.wrong, "wrong_records.json"),
                      )
                    }
                  >
                    导出错题
                  </button>
                </>
              )}
            </div>
            {!pool.length && (
              <section className="empty">
                <h2>
                  {view === "错题集" ? "当前范围没有错题" : "当前范围没有收藏"}
                </h2>
                <p>调整课程、章节或搜索词，也可以先开始一组练习。</p>
                <button
                  onClick={() => {
                    setCourse("");
                    setChapter("");
                    setType("");
                    setSearch("");
                  }}
                >
                  清除筛选
                </button>
              </section>
            )}
            {pool.slice(0, count).map((q, i) => card(q, i))}
            {pool.length > count && (
              <button onClick={() => setCount(count + 30)}>加载更多</button>
            )}
          </>
        )}
        {view === "知识学习" && (
          <KnowledgePage
            {...{
              outlines,
              course,
              chapter,
              search,
              quick,
              setQuick,
              all,
              action,
              api,
            }}
          />
        )}
        {view === "题库管理" && (
          <section className="panel">
            <h2>管理课程内容</h2>
            <p>支持原版 courses / chapters / questions JSON 格式。</p>
            <div className="toolbar">
              <button
                onClick={() =>
                  action(async () => {
                    const imported = await api.importJson();
                    if (!imported) return;
                    const bank = validateBank(imported.data || imported);
                    setPendingImport(mergeBanks(state.bank, bank));
                  })
                }
              >
                导入 JSON
              </button>
              <button
                onClick={() =>
                  action(() => api.exportJson(state.bank, "questions.json"))
                }
              >
                导出完整题库
              </button>
              <button
                disabled={!state.previousSnapshot}
                onClick={() =>
                  update({ ...state.previousSnapshot, previousSnapshot: null })
                }
              >
                撤回上一次修改
              </button>
              <button
                disabled={!course}
                onClick={() => {
                  if (
                    confirm(
                      "删除所选" + (chapter ? "章节" : "课程") + "及其题目？",
                    )
                  ) {
                    const bank = structuredClone(state.bank);
                    if (chapter)
                      bank.courses.find(
                        (c: any) => c.name === course,
                      ).chapters = chapters.filter(
                        (c: any) => c.name !== chapter,
                      );
                    else
                      bank.courses = bank.courses.filter(
                        (c: any) => c.name !== course,
                      );
                    changeBank(bank);
                  }
                }}
              >
                删除所选范围
              </button>
            </div>
            {pendingImport && (
              <div className="notice">
                <h3>导入预览</h3>
                <p>
                  新增 {pendingImport.added} 题 · 内容相同跳过{" "}
                  {pendingImport.skipped} 题 · ID 冲突重新编号{" "}
                  {pendingImport.renamed} 题
                </p>
                <button
                  className="primary"
                  onClick={() => {
                    changeBank(pendingImport.bank);
                    setPendingImport(null);
                    setMessage("题库已导入");
                  }}
                >
                  确认导入
                </button>
                <button onClick={() => setPendingImport(null)}>取消</button>
              </div>
            )}
            <h3>添加单题</h3>
            <div className="form-grid">
              <label>
                课程
                <input
                  value={newCourse || course}
                  onChange={(e) => setNewCourse(e.target.value)}
                  placeholder="现有或新课程"
                />
              </label>
              <label>
                章节
                <input
                  value={newChapter || chapter}
                  onChange={(e) => setNewChapter(e.target.value)}
                  placeholder="现有或新章节"
                />
              </label>
              <label>
                题型
                <select
                  value={newType}
                  onChange={(e) => setNewType(e.target.value)}
                >
                  {["单选题", "多选题", "判断题", "填空题", "综合题"].map(
                    (t) => (
                      <option key={t}>{t}</option>
                    ),
                  )}
                </select>
              </label>
            </div>
            <label className="field">
              题干
              <textarea
                value={newQuestion}
                onChange={(e) => setNewQuestion(e.target.value)}
              />
            </label>
            <label className="field">
              选项（每行一项，自动标为 A、B、C…）
              <textarea
                value={newOptions}
                onChange={(e) => setNewOptions(e.target.value)}
              />
            </label>
            <label className="field">
              答案
              <input
                value={newAnswer}
                onChange={(e) => setNewAnswer(e.target.value)}
                placeholder="如 A、AC、√ 或填空答案"
              />
            </label>
            <button
              className="primary"
              onClick={() =>
                action(async () => {
                  const cName = (newCourse || course).trim(),
                    chName = (newChapter || chapter).trim();
                  if (!cName || !chName || !newQuestion.trim())
                    throw Error("请填写课程、章节和题干");
                  const bank = structuredClone(state.bank);
                  let c = bank.courses.find((c: any) => c.name === cName);
                  if (!c) {
                    c = { name: cName, chapters: [] };
                    bank.courses.push(c);
                  }
                  let ch = c.chapters.find((ch: any) => ch.name === chName);
                  if (!ch) {
                    ch = { name: chName, questions: [] };
                    c.chapters.push(ch);
                  }
                  ch.questions.push({
                    id: crypto.randomUUID(),
                    type: newType,
                    question: newQuestion.trim(),
                    options: newOptions
                      .split("\n")
                      .filter(Boolean)
                      .map((text, i) => ({
                        key: String.fromCharCode(65 + i),
                        text,
                      })),
                    answer: newAnswer.trim(),
                    number: ch.questions.length + 1,
                  });
                  validateBank({
                    courses: [
                      {
                        name: cName,
                        chapters: [
                          { name: chName, questions: [ch.questions.at(-1)] },
                        ],
                      },
                    ],
                  });
                  changeBank(bank);
                  setNewQuestion("");
                  setNewOptions("");
                  setNewAnswer("");
                  setMessage("题目已添加");
                })
              }
            >
              保存题目
            </button>
          </section>
        )}
        {view === "设置" && (
          <SettingsPage
            {...{ state, update, catalog, action, api }}
            apiKey={key}
            setApiKey={setKey}
          />
        )}
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
