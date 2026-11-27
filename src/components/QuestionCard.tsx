import React from "react";
import { judge } from "../questions";
import type { Question } from "../types";
type Props = {
  q: Question;
  index: number;
  testing?: boolean;
  state: any;
  update: (patch: any) => void;
  progress: any;
  answers: Record<string, any>;
  note: (q: Question, patch: any) => void;
  action: (fn: () => Promise<any>) => Promise<void>;
  generate: (q: Question) => Promise<void>;
  busy: boolean;
  catalog: any[];
  removeWrong: (ids: string[]) => void;
  api: any;
};
export function QuestionCard({
  q,
  index,
  testing = false,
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
}: Props) {
  const result = judge(q, answers[q.id]);
  const options =
    q.type === "判断题"
      ? [
          { key: "√", text: "正确" },
          { key: "×", text: "错误" },
        ]
      : q.options || [];
  return (
    <article className="question" id={"question-" + q.id} key={q.id}>
      <div className="row muted">
        <span>
          {q.type} · {q.chapter}
        </span>
        <button
          className="quiet"
          onClick={() =>
            update({
              favorites: { ...state.favorites, [q.id]: !state.favorites[q.id] },
            })
          }
        >
          {state.favorites[q.id] ? "★ 已收藏" : "☆ 收藏"}
        </button>
      </div>
      <h3>
        {index + 1}. {q.question}
      </h3>
      {judge(q, q.answer) === null && <p className="caution">答案待核对 · 本题不计入判分</p>}
      {testing ? (
        options.length ? (
          <div className="options">
            {options.map((o: any) => (
              <label
                className={
                  (
                    Array.isArray(answers[q.id])
                      ? answers[q.id].includes(o.key)
                      : answers[q.id] === o.key
                  )
                    ? "selected"
                    : ""
                }
                key={o.key}
              >
                <input
                  disabled={progress.submitted}
                  type={q.type === "多选题" ? "checkbox" : "radio"}
                  name={q.id}
                  checked={
                    Array.isArray(answers[q.id])
                      ? answers[q.id].includes(o.key)
                      : answers[q.id] === o.key
                  }
                  onChange={() => {
                    const old = answers[q.id] || [];
                    const answer =
                      q.type === "多选题"
                        ? old.includes(o.key)
                          ? old.filter((x: string) => x !== o.key)
                          : [...old, o.key]
                        : o.key;
                    update({
                      progress: {
                        ...progress,
                        answers: { ...answers, [q.id]: answer },
                      },
                    });
                  }}
                />
                <b>{o.key}</b> {o.text}
              </label>
            ))}
          </div>
        ) : (
          <input
            disabled={progress.submitted}
            placeholder="输入答案"
            value={answers[q.id] || ""}
            onChange={(e) =>
              update({
                progress: {
                  ...progress,
                  answers: { ...answers, [q.id]: e.target.value },
                },
              })
            }
          />
        )
      ) : (
        <p>{options.map((o: any) => o.key + ". " + o.text).join("　")}</p>
      )}
      {(!testing || progress.submitted) && (
        <div className={"answer " + (result === false ? "incorrect" : "")}>
          <strong>
            {testing
              ? result === null
                ? "待人工核对"
                : result
                  ? "回答正确"
                  : "需要巩固"
              : "参考答案"}
          </strong>
          　{String(q.answer || "未提供")}{" "}
          {q.explanation && <p>{q.explanation}</p>}
          {state.wrong[q.id] && (
            <button onClick={() => removeWrong([q.id])}>移出错题集</button>
          )}
        </div>
      )}
      <details>
        <summary>
          笔记与解析{state.notes[q.id]?.text ? " · 已记录" : ""}
        </summary>
        <textarea
          placeholder="普通笔记，自动保存"
          value={state.notes[q.id]?.text || ""}
          onChange={(e) => note(q, { text: e.target.value })}
        />
        <p className="muted">AI 解析</p>
        <textarea
          aria-label="AI 解析"
          placeholder="AI 解析，可编辑或清空"
          value={state.notes[q.id]?.ai_text || ""}
          onChange={(e) => note(q, { ai_text: e.target.value })}
        />
        <button disabled={busy} onClick={() => action(() => generate(q))}>
          生成 / 更新 AI 解析
        </button>
        <button
          onClick={() =>
            action(async () => {
              const image = await api.pickImage();
              if (image)
                note(q, {
                  images: [...(state.notes[q.id]?.images || []), image],
                });
            })
          }
        >
          添加图片笔记
        </button>
        <div className="images">
          {(state.notes[q.id]?.images || []).map((im: any, i: number) => (
            <figure key={i}>
              <img src={typeof im === "string" ? im : im.dataUrl || im.url} />
              <button
                onClick={() =>
                  note(q, {
                    images: state.notes[q.id].images.filter(
                      (_: any, j: number) => i !== j,
                    ),
                  })
                }
              >
                删除图片
              </button>
            </figure>
          ))}
        </div>
      </details>
      <details>
        <summary>题目来源</summary>
        {Boolean(q.reviewStatus) && <p className="muted">核对记录：{String(q.reviewStatus)}</p>}
        {q.reviewIssues?.length ? <p className="caution">{q.reviewIssues.join("；")}</p> : null}
      <div className="source-provenance">
        {(q.sources || []).map((source: any, i: number) => {
          const normalizedPath = (file: string) => file.replace(/\\/g, "/");
          const entry = catalog.find((c) => normalizedPath(c.file) === normalizedPath(source.file));
          const label = String(source.file).split(/[\\/]/).pop() +
            (source.page ? ` · 第 ${source.page} 页` : "") +
            (source.number ? ` · 第 ${source.number} 题` : "");
          return <div key={i}>
            <span title={source.file}>{label}</span>
            {source.answerPage && <small className="muted"> · 答案第 {source.answerPage} 页</small>}
            {entry ? (
            <button
              className="quiet"
              onClick={() =>
                action(() =>
                  api.openSource(
                    entry.relativePath.replace(/^data\//, ""),
                    source.page,
                  ),
                )
              }
            >
              打开原卷
            </button>
          ) : null}</div>;
        })}
      </div>
        {!q.sources?.length && <small className="muted">
          {typeof q.source === "string"
            ? q.source
            : JSON.stringify(q.source || q.sources || "")}
        </small>}
      </details>
    </article>
  );
}
